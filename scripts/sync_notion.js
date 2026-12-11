import { Client, APIErrorCode, isNotionClientError } from "@notionhq/client";
import dotenv from "dotenv";
import { NotionToMarkdown } from "notion-to-md";
import {
  formatDate,
  createSlugFromTitle,
  calculateReadingTime,
  generateMarkdownFile,
  clearContentDirectory,
  processMarkdownImages,
  clearImagesDirectory,
} from "./utils.js";

dotenv.config();

const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_DATABASE_ID = process.env.NOTION_DATABASE_ID;

// Each pageToMarkdown issues many block requests, so keep page concurrency at 1
// unless the workspace plan clearly allows a higher Notion rate budget.
const PAGE_CONCURRENCY = Number(process.env.NOTION_PAGE_CONCURRENCY || 1);
const MAX_RETRIES = Number(process.env.NOTION_MAX_RETRIES || 8);
const BASE_RETRY_MS = Number(process.env.NOTION_RETRY_BASE_MS || 1000);
const PAGE_GAP_MS = Number(process.env.NOTION_PAGE_GAP_MS || 350);

// Shared cooldown so parallel retries don't stampede after a 429.
let rateLimitPauseUntil = 0;

if (!NOTION_TOKEN || !NOTION_DATABASE_ID) {
  throw new Error(
    "Required environment variables are not set: NOTION_TOKEN or NOTION_DATABASE_ID"
  );
}

export const notion = new Client({
  auth: NOTION_TOKEN,
});

const n2m = new NotionToMarkdown({ notionClient: notion });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(error) {
  if (!error) return false;

  if (isNotionClientError(error)) {
    return (
      error.code === APIErrorCode.RateLimited ||
      error.code === APIErrorCode.ServiceUnavailable ||
      error.code === APIErrorCode.InternalServerError ||
      error.code === APIErrorCode.ConflictError
    );
  }

  const status = error.status || error.statusCode;
  if (status === 429 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  const message = String(error.message || error).toLowerCase();
  return (
    message.includes("rate_limited") ||
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("socket hang up")
  );
}

function getRetryDelayMs(error, attempt) {
  const retryAfterHeader =
    error?.headers?.["retry-after"] || error?.headers?.get?.("retry-after");
  const retryAfterSeconds = Number(retryAfterHeader);

  if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return retryAfterSeconds * 1000;
  }

  // Exponential backoff with light jitter
  const expo = BASE_RETRY_MS * 2 ** attempt;
  const jitter = Math.floor(Math.random() * 250);
  return expo + jitter;
}

function noteRateLimitPause(delayMs) {
  rateLimitPauseUntil = Math.max(rateLimitPauseUntil, Date.now() + delayMs);
}

async function waitForSharedRateLimitPause() {
  const waitMs = rateLimitPauseUntil - Date.now();
  if (waitMs > 0) {
    console.warn(`Shared Notion cooldown active. Waiting ${waitMs}ms...`);
    await sleep(waitMs);
  }
}

async function withRetry(label, fn) {
  let lastError;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    await waitForSharedRateLimitPause();

    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (!isRetryableError(error) || attempt === MAX_RETRIES) {
        break;
      }

      const delayMs = getRetryDelayMs(error, attempt);
      if (
        isNotionClientError(error) &&
        error.code === APIErrorCode.RateLimited
      ) {
        noteRateLimitPause(delayMs);
      }

      console.warn(
        `Retryable error on ${label} (attempt ${attempt + 1}/${MAX_RETRIES + 1}). Waiting ${delayMs}ms...`
      );
      await sleep(delayMs);
    }
  }

  throw lastError;
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await mapper(items[current], current);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) || 1 },
    () => worker()
  );
  await Promise.all(workers);
  return results;
}

async function fetchPageContent(pageId, title = pageId) {
  const mdblocks = await withRetry(`pageToMarkdown:${title}`, () =>
    n2m.pageToMarkdown(pageId)
  );
  const mdString = n2m.toMarkdownString(mdblocks);
  const content = mdString?.parent?.trim() || "";

  if (!content) {
    throw new Error(
      `Empty markdown body for "${title}" (${pageId}). Page may be empty or blocks failed to convert.`
    );
  }

  return content;
}

function buildPostFromDatabaseItem(postInDB, content) {
  const title = postInDB.properties.Name.title[0]?.plain_text;
  if (!title) {
    return null;
  }

  const post = {
    title,
    content,
    slug:
      postInDB.properties.Slug.rich_text[0]?.plain_text ||
      createSlugFromTitle(title),
    description:
      postInDB.properties["SEO Description"].rich_text[0]?.plain_text,
    date: postInDB.properties["Create at"].date?.start,
    author: postInDB.properties.Author.people[0]?.name,
    categories: postInDB.properties.HashTag.multi_select || [],
    status: postInDB.properties.Status.status?.name,
    external: false,
    draft: false,
  };

  post.draft = post.status === "Draft" || post.status === "Editing";

  if (!post.description || !post.date || !post.author) {
    console.warn(
      `Post "${title}" is missing recommended fields (description, date, or author) but will remain ${post.draft ? "hidden" : "visible"} based on Notion status "${post.status}"`
    );
  }

  const formattedDate = formatDate(post.date);
  if (formattedDate) {
    post.date = formattedDate.toISOString().slice(0, 10);
  }

  post.readingTime = calculateReadingTime(post.content);
  return post;
}

export const extractPosts = async (response) => {
  const databaseItems = response.results;

  const posts = await mapWithConcurrency(
    databaseItems,
    PAGE_CONCURRENCY,
    async (postInDB) => {
      const title =
        postInDB.properties.Name.title[0]?.plain_text || postInDB.id;

      console.log(`Fetching content: ${title}`);
      const content = await fetchPageContent(postInDB.id, title);
      if (PAGE_GAP_MS > 0) {
        await sleep(PAGE_GAP_MS);
      }
      return buildPostFromDatabaseItem(postInDB, content);
    }
  );

  return posts.filter((post) => post !== null);
};

export async function getListPost() {
  const databaseId = process.env.NOTION_DATABASE_ID || "";
  const posts = [];
  let cursor;

  do {
    const response = await withRetry("databases.query", () =>
      notion.databases.query({
        database_id: databaseId,
        filter: {
          property: "Status",
          status: {
            equals: "Published",
          },
        },
        start_cursor: cursor,
      })
    );

    posts.push(...(await extractPosts(response)));
    cursor = response.has_more ? response.next_cursor : undefined;
  } while (cursor);

  return posts;
}

async function main() {
  // Fetch first. Only clear + write after every Published page has real content.
  // A failed sync must not wipe previously good markdown.
  const posts = await getListPost();
  console.log(`Fetched ${posts.length} posts with content. Writing files...`);

  if (posts.length === 0) {
    throw new Error("No published posts returned from Notion.");
  }

  await Promise.all([clearContentDirectory(), clearImagesDirectory()]);

  let writeFailures = 0;

  for (const post of posts) {
    post.content = await processMarkdownImages(post.content);

    const result = await generateMarkdownFile(post);
    if (result.success) {
      console.log(
        `✅ ${result.isNew ? "Created" : "Updated"}: ${result.path}`
      );
    } else {
      writeFailures += 1;
      console.error(`❌ Failed to process ${post.slug}: ${result.error}`);
    }
  }

  if (writeFailures > 0) {
    throw new Error(`Failed to write ${writeFailures} markdown file(s).`);
  }

  console.log(`Sync completed successfully (${posts.length} posts).`);
}

main().catch((error) => {
  console.error("Error in main process:", error);
  process.exit(1);
});
