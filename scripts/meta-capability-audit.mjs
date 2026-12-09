#!/usr/bin/env node
// CLI audit kapabilitas Meta (read-only). Logika ada di src/lib/meta/capability-audit.mjs (juga dipakai halaman admin Meta Sync).
import { writeFileSync, mkdirSync } from "node:fs";
import { runAudit, toMarkdown, scrub } from "../src/lib/meta/capability-audit.mjs";

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
  runAudit(process.env, { discovery: arg("discovery"), hashtag: arg("hashtag") }).then((r) => {
    const dir = arg("out") ?? "meta-audit"; mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/capability-matrix.json`, JSON.stringify(r, null, 2)); writeFileSync(`${dir}/capability-matrix.md`, toMarkdown(r));
    console.log(`Selesai: ${r.rows.length} pengujian → ${dir}/capability-matrix.md (token tidak ditulis)`);
  }).catch((e) => { console.error(scrub(e.message, [process.env.META_ACCESS_TOKEN, process.env.META_APP_SECRET])); process.exit(1); });
}
