#!/usr/bin/env node
"use strict";
/**
 * Tulis public/desktop/latest.json untuk update dari dalam aplikasi.
 *   node scripts/release-manifest.js --mac dist/X.zip https://drive.google.com/file/d/ID/view \
 *        --win dist/Setup.exe https://drive.google.com/file/d/ID/view --notes "Tab baru & update otomatis"
 * Versi diambil dari package.json. SHA-256 dihitung dari file yang sama persis dengan yang diunggah;
 * aplikasi menolak file unduhan yang hash-nya beda.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const args = process.argv.slice(2);
const pkg = require("../package.json");
const out = { version: pkg.version, notes: "", released: new Date().toISOString() };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--notes") { out.notes = args[++i] || ""; continue; }
  const key = a === "--mac" ? "mac-arm64" : a === "--mac-intel" ? "mac-x64" : a === "--win" ? "win-x64" : null;
  if (!key) { console.error(`Argumen tidak dikenal: ${a}`); process.exit(1); }
  const file = args[++i], url = args[++i];
  if (!file || !fs.existsSync(file) || !/^https:\/\//.test(url || "")) { console.error(`${a} butuh <file> <link https>`); process.exit(1); }
  const buf = fs.readFileSync(file);
  out[key] = { url, sha256: crypto.createHash("sha256").update(buf).digest("hex"), size: buf.length };
}
const dest = path.join(__dirname, "..", "..", "public", "desktop", "latest.json");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out, null, 2) + "\n");
console.log(`Ditulis ${dest}\n${JSON.stringify(out, null, 2)}`);
