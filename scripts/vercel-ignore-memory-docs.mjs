#!/usr/bin/env node

import { spawnSync } from "node:child_process";

// Vercel: exit 0 skips the build; any other exit code builds.
const allowedPaths = new Set([
  ".agents/rules/project-memory.md",
  "AGENTS.md",
  "CLAUDE.md",
  "PROJECT_STATE.md",
  "TASK_QUEUE.md",
  "HANDOVER.md",
  "DECISIONS.md",
  "CHANGELOG.md",
]);

function git(args) {
  return spawnSync("git", args, { encoding: "utf8" });
}

function build(reason) {
  console.log(`Build required: ${reason}`);
  process.exit(1);
}

const isSha = (value) => /^[0-9a-f]{40}$/.test(value ?? "");

// Base for the diff. Normally the last successful deployment of this branch.
// A preview branch with no successful deployment yet (new branch) uses its
// merge-base with the production branch instead, so a docs-only branch does
// not build a preview. Every failure still builds (fail-closed).
function baseSha() {
  const previousSha = process.env.VERCEL_GIT_PREVIOUS_SHA;
  if (isSha(previousSha)) return previousSha;

  if (process.env.VERCEL_ENV !== "preview") {
    build("previous successful deployment SHA unavailable");
  }
  const mainBranch = process.env.MEMORY_DOCS_BASE_BRANCH || "main";
  if (process.env.VERCEL_GIT_COMMIT_REF === mainBranch) {
    build("previous successful deployment SHA unavailable");
  }
  const fetched = git(["fetch", "--quiet", "--no-tags", "--depth=200", "origin", mainBranch]);
  if (fetched.status !== 0) build("production branch could not be fetched");
  const mergeBase = git(["merge-base", "HEAD", "FETCH_HEAD"]);
  const sha = mergeBase.stdout.trim();
  if (mergeBase.status !== 0 || !isSha(sha)) {
    build("merge-base with production branch unavailable");
  }
  return sha;
}

const previousSha = baseSha();

if (git(["cat-file", "-e", `${previousSha}^{commit}`]).status !== 0) {
  build("previous commit unavailable in Git checkout");
}

if (git(["merge-base", "--is-ancestor", previousSha, "HEAD"]).status !== 0) {
  build("previous commit is not an ancestor of HEAD");
}

const diff = git([
  "diff",
  "--name-only",
  "-z",
  "--no-renames",
  "--no-ext-diff",
  previousSha,
  "HEAD",
  "--",
]);
if (diff.status !== 0) build("Git diff could not be verified");

const changedPaths = diff.stdout.split("\0").filter(Boolean);
if (changedPaths.length === 0) build("Git diff is empty");
if (changedPaths.some((path) => !allowedPaths.has(path))) {
  build("change outside memory documentation allowlist");
}

console.log("Skipping build: only approved memory documentation changed");
