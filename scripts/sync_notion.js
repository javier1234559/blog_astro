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

// Page-level concurrency. Keep at 1; real limiting happens per HTTP request below.
const PAGE_CONCURRENCY = Number(process.env.NOTION_PAGE_CONCURRENCY || 1);
const MAX_RETRIES = Number(process.env.NOTION_MAX_RETRIES || 5);
const BASE_RETRY_MS = Number(process.env.NOTION_RETRY_BASE_MS || 1000);
const PAGE_GAP_MS = Number(process.env.NOTION_PAGE_GAP_MS || 200);
// Official free/plus budget: 180 req / 60s (~3/s avg). Stay slightly under.
const REQUESTS_PER_SECOND = Number(process.env.NOTION_REQUESTS_PER_SECOND || 2.5);
const MIN_RATE_LIMIT_WAIT_MS = Number(
  process.env.NOTION_MIN_RATE_LIMIT_WAIT_MS || 15000
);
const SDK_MAX_RETRIES = Number(process.env.NOTION_SDK_MAX_RETRIES || 5);

// Shared cooldown so retries don't stampede after a 429.
// Docs: avoid independent retry loops creating a second traffic spike.
let rateLimitPauseUntil = 0;

if (!NOTION_TOKEN || !NOTION_DATABASE_ID) {
  throw new Error(
    "Required environment variables are not set: NOTION_TOKEN or NOTION_DATABASE_ID"
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForSharedRateLimitPause() {
  const waitMs = rateLimitPauseUntil - Date.now();
  if (waitMs > 0) {
    console.warn(`Shared Notion cooldown active. Waiting ${waitMs}ms...`);
    await sleep(waitMs);
  }
}

function noteRateLimitPause(delayMs) {
  rateLimitPauseUntil = Math.max(rateLimitPauseUntil, Date.now() + delayMs);
}

/**
 * Serialize + pace every Notion HTTP call.
 * Notion docs: put outgoing requests through a queue so a burst does not
 * consume the connection's full request budget.
 * notion-to-md fans out many blocks.children calls inside one pageToMarkdown().
 */
function createThrottledFetch(baseFetch, requestsPerSecond) {
  const minIntervalMs = Math.ceil(1000 / Math.max(requestsPerSecond, 0.5));
  let chain = Promise.resolve();
  let nextAvailableAt = 0;

  return (url, init) => {
    const run = chain.then(async () => {
      await waitForSharedRateLimitPause();

      const waitMs = Math.max(0, nextAvailableAt - Date.now());
      if (waitMs > 0) {
        await sleep(waitMs);
      }

      nextAvailableAt = Date.now() + minIntervalMs;
      return baseFetch(url, init);
    });

    // Keep the queue moving even when a request fails.
    chain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  };
}

export const notion = new Client({
  auth: NOTION_TOKEN,
  // SDK 5+: automatic Retry-After handling for 429 / 529
  // https://github.com/makenotion/notion-sdk-js#automatic-retries
  retry: {
    maxRetries: SDK_MAX_RETRIES,
    initialRetryDelayMs: 1000,
    maxRetryDelayMs: 60000,
  },
  fetch: createThrottledFetch(
    (...args) => fetch(...args),
    REQUESTS_PER_SECOND
  ),
});

const n2m = new NotionToMarkdown({ notionClient: notion });

function readHeader(headers, name) {
  if (!headers) return null;
  if (typeof headers.get === "function") {
    return headers.get(name);
  }
  return headers[name] || headers[name.toLowerCase()] || null;
}

function readRetryAfterSeconds(error) {
  const headerValue = readHeader(error?.headers, "retry-after");
  const fromHeader = Number(headerValue);
  if (Number.isFinite(fromHeader) && fromHeader > 0) {
    return fromHeader;
  }

  try {
    const body =
      typeof error?.body === "string" ? JSON.parse(error.body) : error?.body;
    const fromBody = Number(body?.additional_data?.retry_after);
    if (Number.isFinite(fromBody) && fromBody > 0) {
      return fromBody;
    }
  } catch {
    // ignore malformed bodies
  }

  return null;
}

function isRateLimitedError(error) {
  if (isNotionClientError(error) && error.code === APIErrorCode.RateLimited) {
    return true;
  }
  return error?.status === 429 || error?.statusCode === 429;
}

function isRetryableError(error) {
  if (!error) return false;

  if (isNotionClientError(error)) {
    return (
      error.code === APIErrorCode.RateLimited ||
      error.code === APIErrorCode.ServiceUnavailable ||
      error.code === APIErrorCode.InternalServerError ||
      error.code === APIErrorCode.ConflictError ||
      error.code === APIErrorCode.ServiceOverload
    );
  }

  const status = error.status || error.statusCode;
  if (
    status === 429 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    status === 529
  ) {
    return true;
  }

  const message = String(error.message || error).toLowerCase();
  return (
    message.includes("rate_limited") ||
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("service_overload") ||
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("socket hang up")
  );
}

function getRetryDelayMs(error, attempt) {
  const retryAfterSeconds = readRetryAfterSeconds(error);
  const fromRetryAfter =
    retryAfterSeconds != null ? retryAfterSeconds * 1000 : 0;
  const expo = BASE_RETRY_MS * 2 ** attempt;
  const jitter = Math.floor(Math.random() * 250);

  // Never resume a large pageToMarkdown burst after only ~1s.
  if (isRateLimitedError(error)) {
    return Math.max(fromRetryAfter, expo, MIN_RATE_LIMIT_WAIT_MS) + jitter;
  }

  return Math.max(fromRetryAfter, expo) + jitter;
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
      if (isRateLimitedError(error)) {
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

/**
 * SDK 5 / API 2025-09-03: databases.query -> dataSources.query.
 * Discover data_source_id from the database container first.
 * https://developers.notion.com/guides/get-started/upgrade-guide-2025-09-03
 */
async function resolveDataSourceId(databaseId) {
  const database = await withRetry("databases.retrieve", () =>
    notion.databases.retrieve({ database_id: databaseId })
  );

  const dataSources = database.data_sources || [];
  if (!dataSources.length) {
    throw new Error(
      `Database ${databaseId} has no data_sources. Share the database with the integration and confirm API version supports data sources.`
    );
  }

  if (dataSources.length > 1) {
    console.warn(
      `Database has ${dataSources.length} data sources; using the first ("${dataSources[0].name || dataSources[0].id}").`
    );
  }

  console.log(
    `Resolved data_source_id=${dataSources[0].id} from database_id=${databaseId}`
  );
  return dataSources[0].id;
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
  const dataSourceId = await resolveDataSourceId(databaseId);
  const posts = [];
  let cursor;

  do {
    const response = await withRetry("dataSources.query", () =>
      notion.dataSources.query({
        data_source_id: dataSourceId,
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
  console.log(
    `Notion sync starting (sdkRetry=${SDK_MAX_RETRIES}, pageConcurrency=${PAGE_CONCURRENCY}, req/s=${REQUESTS_PER_SECOND}, min429wait=${MIN_RATE_LIMIT_WAIT_MS}ms)`
  );

  // Fetch first. Only clear + write after every Published page has real content.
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
