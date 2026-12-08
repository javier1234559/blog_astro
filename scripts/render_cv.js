#!/usr/bin/env node
/**
 * Render CV PDF with RenderCV (https://github.com/rendercv/rendercv)
 *
 * Usage:
 *   pnpm cv          # install deps if needed, then render public/cv/mycv.pdf
 *   pnpm cv:watch    # re-render on YAML changes
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const cvDir = path.join(root, "cv");
const venvDir = path.join(cvDir, ".venv");
const yamlPath = path.join(cvDir, "Nhat_Nguyen_CV.yaml");
const pdfPath = path.join(root, "public", "cv", "mycv.pdf");
const requirementsPath = path.join(cvDir, "requirements.txt");

const isWin = process.platform === "win32";
const venvPython = path.join(venvDir, isWin ? "Scripts/python.exe" : "bin/python");
const venvPip = path.join(venvDir, isWin ? "Scripts/pip.exe" : "bin/pip");
const venvRendercv = path.join(
  venvDir,
  isWin ? "Scripts/rendercv.exe" : "bin/rendercv",
);

const watch = process.argv.includes("--watch");

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    cwd: options.cwd ?? root,
    env: process.env,
    shell: isWin,
  });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function ensureYaml() {
  if (!fs.existsSync(yamlPath)) {
    console.error(`Missing CV YAML: ${yamlPath}`);
    process.exit(1);
  }
}

function ensureVenv() {
  if (fs.existsSync(venvRendercv)) {
    return;
  }

  console.log("Setting up RenderCV virtualenv (one-time)...");
  fs.mkdirSync(cvDir, { recursive: true });
  run("python3", ["-m", "venv", venvDir]);
  run(venvPip, ["install", "-U", "pip"]);
  run(venvPip, ["install", "-r", requirementsPath]);
  console.log("RenderCV ready.\n");
}

function render() {
  fs.mkdirSync(path.dirname(pdfPath), { recursive: true });

  // Typst must stay enabled: RenderCV builds the PDF from Typst.
  const args = [
    "render",
    yamlPath,
    "--pdf-path",
    path.relative(cvDir, pdfPath),
    "--dont-generate-markdown",
    "--dont-generate-html",
    "--dont-generate-png",
  ];

  if (watch) {
    args.push("--watch");
    console.log(`Watching ${path.relative(root, yamlPath)} ...`);
  } else {
    console.log(`Rendering ${path.relative(root, yamlPath)} -> ${path.relative(root, pdfPath)}`);
  }

  run(venvRendercv, args, { cwd: cvDir });

  if (!watch) {
    if (!fs.existsSync(pdfPath)) {
      console.error(`Expected PDF was not created: ${pdfPath}`);
      process.exit(1);
    }
    console.log(`Done: ${path.relative(root, pdfPath)}`);
  }
}

ensureYaml();
ensureVenv();
render();
