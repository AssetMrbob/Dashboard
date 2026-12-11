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

const previousSha = process.env.VERCEL_GIT_PREVIOUS_SHA;
if (!/^[0-9a-f]{40}$/.test(previousSha ?? "")) {
  build("previous successful deployment SHA unavailable");
}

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
