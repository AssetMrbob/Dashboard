import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve("scripts/vercel-ignore-memory-docs.mjs");

function sh(cwd, ...args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
}

function commit(cwd, files, message) {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(cwd, path, ".."), { recursive: true });
    writeFileSync(join(cwd, path), body);
  }
  sh(cwd, "add", "-A");
  sh(cwd, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", message);
  return sh(cwd, "rev-parse", "HEAD");
}

// origin repo with main, plus a clone checked out on a feature branch.
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "ignore-"));
  const origin = join(root, "origin");
  mkdirSync(origin);
  sh(origin, "init", "-q", "-b", "main");
  const base = commit(origin, { "src/app.ts": "1", "AGENTS.md": "a" }, "base");
  const work = join(root, "work");
  sh(root, "clone", "-q", origin, work);
  sh(work, "checkout", "-q", "-b", "feature");
  return { origin, work, base };
}

function run(cwd, env) {
  const r = spawnSync("node", [script], {
    cwd,
    encoding: "utf8",
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
  });
  return { skipped: r.status === 0, out: r.stdout };
}

test("existing branch: docs-only skips, app or mixed builds", () => {
  const { work, base } = fixture();
  commit(work, { "HANDOVER.md": "h" }, "docs");
  assert.equal(run(work, { VERCEL_GIT_PREVIOUS_SHA: base, VERCEL_ENV: "preview" }).skipped, true);
  commit(work, { "src/app.ts": "2" }, "app");
  assert.equal(run(work, { VERCEL_GIT_PREVIOUS_SHA: base, VERCEL_ENV: "preview" }).skipped, false);
});

test("new preview branch with docs only skips via merge-base with main", () => {
  const { work } = fixture();
  commit(work, { "DECISIONS.md": "d", "AGENTS.md": "b" }, "docs");
  const r = run(work, { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "feature" });
  assert.equal(r.skipped, true, r.out);
});

test("new preview branch with app, mixed, or non-allowlisted docs builds", () => {
  for (const files of [{ "src/app.ts": "2" }, { "AGENTS.md": "b", "package.json": "{}" }, { "docs/x.md": "x" }]) {
    const { work } = fixture();
    commit(work, files, "change");
    assert.equal(run(work, { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "feature" }).skipped, false);
  }
});

test("new branch ahead of main still diffs against merge-base, not main tip", () => {
  const { origin, work } = fixture();
  commit(work, { "AGENTS.md": "b" }, "docs");
  commit(origin, { "src/app.ts": "main-change" }, "main moves");
  assert.equal(run(work, { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "feature" }).skipped, true);
});

test("fail-closed: production without previous SHA, main ref, invalid SHA, missing remote", () => {
  const { work, base } = fixture();
  commit(work, { "AGENTS.md": "b" }, "docs");
  assert.equal(run(work, { VERCEL_ENV: "production" }).skipped, false);
  assert.equal(run(work, { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "main" }).skipped, false);
  assert.equal(run(work, { VERCEL_GIT_PREVIOUS_SHA: "abc", VERCEL_ENV: "production" }).skipped, false);
  assert.equal(run(work, { VERCEL_GIT_PREVIOUS_SHA: "f".repeat(40), VERCEL_ENV: "preview" }).skipped, false);
  sh(work, "remote", "remove", "origin");
  assert.equal(run(work, { VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "feature" }).skipped, false);
  assert.ok(base);
});
