import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { claimOnce, playIfClaimed, type ClaimStore } from "@/lib/notification-sound";

const require = createRequire(import.meta.url);
const SRC = join(process.cwd(), "desktop", "src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");
const htmlFiles = readdirSync(SRC).filter((f) => f.endsWith(".html"));

/** Pemeriksa HTML sederhana: tag seimbang, <style>/<script> tertutup, dokumen berakhir dengan </html>. */
const VOID = new Set(["meta", "link", "br", "img", "input", "hr", "source", "area", "base", "col", "wbr"]);
export function htmlProblems(html: string): string[] {
  const problems: string[] = [];
  const stack: string[] = [];
  const re = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (!m[2]) continue; // komentar / doctype
    const name = m[2].toLowerCase();
    if (m[1]) {
      const top = stack.pop();
      if (top !== name) { problems.push(`penutup </${name}> tidak cocok dengan <${top ?? "-"}>`); break; }
      continue;
    }
    if (VOID.has(name) || m[3].trimEnd().endsWith("/")) continue;
    if (name === "style" || name === "script") {
      const close = html.toLowerCase().indexOf(`</${name}>`, re.lastIndex);
      if (close < 0) { problems.push(`<${name}> tidak pernah ditutup`); break; }
      re.lastIndex = close + name.length + 3;
      continue;
    }
    stack.push(name);
  }
  if (!problems.length && stack.length) problems.push(`tag belum ditutup: ${stack.join(", ")}`);
  if (!problems.length && !/<\/html>\s*$/i.test(html)) problems.push("dokumen tidak berakhir dengan </html>");
  return problems;
}

describe("aplikasi desktop: halaman HTML", () => {
  it("pemeriksa mengenali file rusak seperti setup.html v1.2.0", () => {
    expect(htmlProblems("<html><head><style>a{ x-</head><body></body></html>")).toContain("<style> tidak pernah ditutup");
    expect(htmlProblems("<html><body><div></body></html>").length).toBeGreaterThan(0);
    expect(htmlProblems("<html><body></body></html>\n);junk")).toEqual(["dokumen tidak berakhir dengan </html>"]);
  });
  it.each(htmlFiles)("%s: struktur utuh (style/script tertutup, tag seimbang)", (f) => {
    expect(htmlProblems(read(f))).toEqual([]);
  });
  it("jendela Pengaturan punya tombol Coba notifikasi dan Mulai, dan isi di dalam <body>", () => {
    const html = read("setup.html");
    const body = html.slice(html.indexOf("<body>"), html.indexOf("</body>"));
    expect(body).toMatch(/id="test"/);
    expect(body).toMatch(/id="done"/);
    expect(html.indexOf("</style>")).toBeGreaterThan(-1);
    expect(html.indexOf("</style>")).toBeLessThan(html.indexOf("<body>"));
  });
  it.each([["setup.html", "setup-preload.js", "setupApi"], ["popup.html", "popup-preload.js", "popupApi"], ["update-gate.html", "update-gate-preload.js", "gateApi"]])(
    "%s hanya memakai fungsi yang disediakan %s",
    (page, preload, api) => {
      const exposed = new Set([...read(preload).matchAll(/^\s+(\w+):/gm)].map((m) => m[1]));
      const used = [...read(page).matchAll(new RegExp(`window\\.${api}\\.(\\w+)`, "g"))].map((m) => m[1]);
      expect(used.length).toBeGreaterThan(0);
      for (const fn of used) expect(exposed.has(fn), `${api}.${fn} tidak ada di ${preload}`).toBe(true);
    },
  );
});

describe("aplikasi desktop: notifikasi dari banyak tab", () => {
  const { acceptNotify } = require("../desktop/src/notify-guard.js") as { acceptNotify: (tabs: unknown[], sender: unknown, payload: unknown) => boolean };
  const wc = (n: number) => ({ id: n });
  const tab = (w: object) => ({ view: { webContents: w } });
  const [a, b, c] = [wc(1), wc(2), wc(3)];
  const tabs = [tab(a), tab(b), tab(c)];

  it("diterima dari tab mana pun, bukan hanya tab pertama", () => {
    for (const w of [a, b, c]) expect(acceptNotify(tabs, w, { title: "QC" })).toBe(true);
  });
  it("tab yang dipindah ke depan atau tab pertama yang ditutup tetap diterima", () => {
    expect(acceptNotify([tab(c), tab(a), tab(b)], b, { title: "QC" })).toBe(true);
    expect(acceptNotify([tab(b), tab(c)], c, { title: "QC" })).toBe(true);
  });
  it("pengirim di luar daftar tab ditolak, juga isi yang bukan objek", () => {
    expect(acceptNotify(tabs, wc(99), { title: "QC" })).toBe(false);
    expect(acceptNotify(tabs, a, null)).toBe(false);
    expect(acceptNotify(tabs, a, "teks")).toBe(false);
    expect(acceptNotify([], a, {})).toBe(false);
  });
  it("main.js memakai acceptNotify, tidak lagi membatasi ke tabs[0]", () => {
    const main = read("main.js");
    const handler = main.slice(main.indexOf('ipcMain.on("desktop:notify"'), main.indexOf("/* ---------------- Tray"));
    expect(handler).toContain("acceptNotify(tabs, e.sender, n)");
    expect(handler).not.toMatch(/tabs\[0\]/);
    expect(main).toMatch(/require\("\.\/notify-guard"\)/);
  });
});

describe("suara notifikasi di banyak tab", () => {
  const mem = (): ClaimStore => { const m = new Map<string, string>(); return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) }; };
  const tabOf = (store: ClaimStore, ready: boolean, played: string[], name: string) => (id: string) =>
    playIfClaimed(id, ready, async (x) => claimOnce(store, x), () => { played.push(`${name}:${id}`); return true; });

  it("tab senyap tidak menghabiskan klaim: tab yang audionya siap tetap berbunyi, urutan apa pun", () => {
    return Promise.all([["senyap", "siap"], ["siap", "senyap"]].map(async (order) => {
      const store = mem(); const played: string[] = [];
      const tabs = { senyap: tabOf(store, false, played, "senyap"), siap: tabOf(store, true, played, "siap") };
      for (const name of order) await tabs[name as "senyap" | "siap"]("n1");
      expect(played).toEqual(["siap:n1"]);
    }));
  });
  it("dua tab siap: tetap hanya satu bunyi", async () => {
    const store = mem(); const played: string[] = [];
    await tabOf(store, true, played, "a")("n1"); await tabOf(store, true, played, "b")("n1");
    expect(played).toEqual(["a:n1"]);
  });
  it("tidak ada tab siap: tidak bunyi, dan klaim tidak terbuang untuk tab yang siap kemudian", async () => {
    const store = mem(); const played: string[] = [];
    await tabOf(store, false, played, "a")("n1");
    expect(played).toEqual([]);
    await tabOf(store, true, played, "b")("n1");
    expect(played).toEqual(["b:n1"]);
  });
  it("app desktop mengaktifkan audio sendiri saat pemantau dimuat", () => {
    const src = readFileSync(join(process.cwd(), "src/components/spv3/notification-sound.tsx"), "utf8");
    const watcher = src.slice(src.indexOf("export function NotificationWatcher"), src.indexOf("export function NotificationPrompt") > 0 ? src.indexOf("export function NotificationPrompt") : undefined);
    expect(watcher).toMatch(/mrbobDesktop[\s\S]{0,80}unlockAudioNow\(\)/);
    expect(watcher).toContain("playIfClaimed(");
  });
  it("kartu popup: area tutup di pojok kanan atas lebar dan tidak pernah membuka aplikasi", () => {
    const html = read("popup.html");
    const m = html.match(/\.x \{[^}]*width:(\d+)px;\s*height:(\d+)px/);
    expect(m, "gaya .x tidak ditemukan").not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(40);
    expect(Number(m![2])).toBeGreaterThanOrEqual(40);
    // klik kartu di pojok kanan atas harus menutup, bukan membuka
    expect(html).toMatch(/clientX > r\.right - \d+ && e\.clientY < r\.top \+ \d+\) \{ window\.popupApi\.close/);
  });
  it("versi installer Windows sama dengan versi aplikasi", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "desktop/package.json"), "utf8")) as { version: string };
    const nsi = readFileSync(join(process.cwd(), "desktop/build/installer.nsi"), "utf8");
    expect(nsi.match(/!define VERSION "([^"]+)"/)?.[1]).toBe(pkg.version);
  });
  it("layar update: penutup dipasang di main.js dan tidak bisa dilewati", () => {
    const main = read("main.js");
    expect(main).toContain("update-gate.html");
    expect(main).toMatch(/function syncGate\(\)/);
    expect(main).toMatch(/function raiseGate\(\)[\s\S]*addChildView\(gate\)/);
    expect(main).toMatch(/layoutTabs\(\) \{[\s\S]*?raiseGate\(\);\s*\}/); // tab baru tidak boleh menutupi layar update
    expect(main).toMatch(/if \(first\) \{[\s\S]*showMain\(\)/);
    const html = read("update-gate.html");
    expect(html).toContain('id="go"');
    expect(html).not.toMatch(/Nanti|Lewati|Tutup/); // tanpa jalan keluar kecuali Keluar aplikasi saat gagal
  });
});


describe("desktop tab close button",()=>{
  it("does not activate a tab before the close click",()=>{
    const html=readFileSync(join(process.cwd(),"desktop/src/tabbar.html"),"utf8");
    expect(html).not.toContain("el.onmousedown =");
    expect(html).toContain("x.onmousedown = (e) => { e.stopPropagation(); }");
    expect(html).toContain("tabs.close(t.id)");
    expect(html).toContain('!e.target.closest(".x")');
  });
});
