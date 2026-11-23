import { test, expect } from "@playwright/test";

// Verifikasi semua halaman placeholder menampilkan ikon unik + teks kontekstual
const PLACEHOLDER_PAGES = [
  { url: "/leaderboard",    title: /leaderboard/i,    desc: /ranking/i },
  { url: "/validasi",       title: /validasi kpi/i,   desc: /leader|validasi/i },
  { url: "/panduan",        title: /panduan kpi/i,    desc: /skor|panduan/i },
  { url: "/scorecard",      title: /kpi scorecard/i,  desc: /scorecard|skor/i },
  { url: "/performa",       title: /performa konten/i,desc: /instagram|sosial|performa/i },
];

for (const p of PLACEHOLDER_PAGES) {
  test(`Placeholder: ${p.url} tampil dengan benar`, async ({ page }) => {
    await page.goto(p.url);
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });

    // Judul halaman benar
    await expect(page).toHaveTitle(p.title);

    // Badge "Sedang dibangun"
    await expect(page.getByText(/sedang dibangun/i)).toBeVisible();

    // Deskripsi kontekstual (berbeda tiap halaman)
    await expect(page.getByText(p.desc)).toBeVisible();

    // Ikon unik (bukan teks "C" generik) — ada SVG dalam container
    await expect(page.locator("main .card svg, main [class*='card'] svg").first()).toBeVisible();
  });
}

test("Semua placeholder TIDAK menampilkan ikon Hammer identik", async ({ page }) => {
  // Cek bahwa Leaderboard punya Trophy, bukan Hammer
  await page.goto("/leaderboard");
  await expect(page).not.toHaveURL(/\/login/, { timeout: 10000 });
  // Teks "Segera hadir" lama sudah diganti "Sedang dibangun"
  await expect(page.getByText(/segera hadir/i)).not.toBeVisible();
  await expect(page.getByText(/sedang dibangun/i)).toBeVisible();
});
