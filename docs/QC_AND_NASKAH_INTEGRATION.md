# Panduan Teknis & Arsitektur Integrasi QC & Naskah

Dokumen ini disusun untuk memudahkan pengembang/pemilik sistem dalam menghubungkan logika kalkulasi penilaian dari repositori [creative-marketing-mrbob/qc-dashboard](https://github.com/creative-marketing-mrbob/qc-dashboard) ke dalam modul **Quality Control (QC)** dan **Dokumen Naskah** yang baru saja dibangun.

---

## 1. Ringkasan File & Komponen yang Dibangun

```
Dashboard/
├── src/
│   ├── lib/
│   │   ├── qc.ts                         # Definisi tipe data, konfigurasi status, dan rubrik default
│   │   └── nav.ts                        # Navigasi sidebar (menambahkan "Buat Naskah" & "QC")
│   ├── components/
│   │   ├── icon.tsx                      # Icon navigation (FileText & ClipboardCheck)
│   │   └── qc/
│   │       ├── visual-annotator.tsx      # Canvas review interaktif untuk DESAIN (SVG overlay, pin, shape)
│   │       ├── video-annotator.tsx       # Player review interaktif untuk VIDEO (timestamp & frame pause)
│   │       └── qc-rubric-card.tsx        # Kartu rubrik evaluasi & keputusan leader (tempat pasang logika)
│   └── app/(app)/
│       ├── scorecard/scorecard.tsx       # KPI Scorecard sederhana (tanpa satuan, durasi, ket, skor)
│       ├── qc/
│       │   ├── page.tsx                  # Server component modul QC
│       │   └── qc-dashboard.tsx          # Form pengajuan QC + daftar karya + review workspace
│       └── naskah/
│           ├── page.tsx                  # Server component Dokumen Naskah
│           ├── naskah-dashboard.tsx      # Tampilan awal ala Google Docs (pencarian, template, grid)
│           └── [id]/
│               ├── page.tsx              # Server component detail naskah
│               └── naskah-editor.tsx     # Editor ala Notion (BlockNote) + thread komentar leader
```

---

## 2. Struktur Data & Model Koordinat

### A. Format Anotasi Visual (Desain & Video)
Koordinat disimpan dalam persentase **0% - 100%** terhadap kontainer visual. Pendekatan persentase ini memastikan pin dan bentuk koreksi **selalu akurat di posisi yang sama** baik dibuka di monitor besar, laptop, maupun tablet (fully responsive).

```typescript
export interface QcAnnotation {
  id: string;
  tool: "pointer" | "comment" | "circle" | "rect" | "text" | "arrow";
  x: number;               // Koordinat X dalam persen (0 - 100)
  y: number;               // Koordinat Y dalam persen (0 - 100)
  width?: number;          // Lebar bentuk dalam persen (untuk kotak / lingkaran)
  height?: number;         // Tinggi bentuk dalam persen (untuk kotak / lingkaran)
  text?: string;           // Teks catatan koreksi
  color: string;           // Kode hex warna anotasi (#ef4444, #f59e0b, #3b82f6, #10b981)
  timestamp?: number;      // Detik saat video dipause (khusus tipe VIDEO, misal: 14.5)
  timestampFormatted?: string; // Format waktu rapi (misal: "00:14")
  author: string;          // Nama leader / korektor
  createdAt: string;       // Timestamp catatan
  resolved: boolean;       // Status apakah revisi sudah diselesaikan
}
```

### B. Integrasi Timestamp Video
- Pada `video-annotator.tsx`, saat leader mem-pause video, video player otomatis berada dalam mode anotasi.
- Catatan komentar yang dibuat otomatis mengikat `videoRef.current.currentTime`.
- Setiap item komentar di sidebar memiliki tombol badge timestamp (misal: `▶ 00:14`). Saat diklik, fungsi `seekTo(seconds)` dipanggil:
  ```typescript
  videoRef.current.currentTime = seconds;
  videoRef.current.pause();
  ```
  Ini langsung memindahkan frame video ke detik tersebut dan menampilkan anotasi yang relevan di detik itu (+/- 1.5 detik toleransi tampilan).

---

## 3. Cara Menghubungkan Logika Kalkulasi dari `qc-dashboard`

Logika kalkulasi rubrik mutu konten ditempatkan secara terpusat di komponen:
`src/components/qc/qc-rubric-card.tsx` dan `src/lib/qc.ts`.

### A. Kriteria Standar Mutu Konten (`src/lib/qc.ts`)
Saat ini telah disiapkan parameter standar berdasarkan tipe konten:
- **Desain**:
  1. Kesesuaian Brand & Guideline (Bobot 25%)
  2. Hierarki Visual & Komposisi Layout (Bobot 25%)
  3. Keterbacaan Teks (Bobot 25%)
  4. Kejelasan Call-To-Action (Bobot 25%)
- **Video**:
  1. Daya Tarik Hook 3 Detik Awal (Bobot 30%)
  2. Kejernihan Audio & Balancing Backsound (Bobot 25%)
  3. Ritme Visual & Transisi (Bobot 25%)
  4. Kejelasan Pesan Inti & CTA Akhir (Bobot 20%)
- **Naskah**:
  1. Trigger Hook & Empathy Point (Bobot 30%)
  2. Struktur Argumen & Kepadatan Value (Bobot 30%)
  3. Tone of Voice (Bobot 20%)
  4. Call to Action & Engagement Prompt (Bobot 20%)

### B. Titik Injeksi Logika Perhitungan
Buka file `src/components/qc/qc-rubric-card.tsx` pada baris:
```typescript
// Ganti logika kalkulasi di sini jika menggunakan algoritma khusus dari repo qc-dashboard:
const totalWeight = items.reduce((acc, c) => acc + c.weight, 0);
const weightedScore = Math.round(
  items.reduce((acc, c) => acc + (c.score * c.weight) / (totalWeight || 100), 0)
);
```

Jika di repo `qc-dashboard` Anda memiliki formula seperti:
- Pengurangan skor berdasarkan jumlah revisi aktif (`unresolvedPenalty`).
- Nilai ambang batas otomatis (misal: `score >= 85` -> otomatis ACC, `score < 70` -> wajib Revisi Mayor).
- Bobot kualitatif atau pengali platform (TikTok vs IG Reels).

Anda cukup mengimpor atau menempelkan fungsi kalkulator Anda ke `src/lib/qc.ts` lalu panggil di `QcRubricCard`.

---

## 4. Format Dokumen Naskah & Integrasi Kalender

1. **Format Tampilan Awal**: Meniru konsep Google Docs:
   - Pencarian instan naskah (judul, topik, keyword).
   - Template cepat: *Naskah Kosong*, *Script Reels Hook 3s*, *Carousel Edukasi 5 Slide*, dan *Campaign Promo*.
   - Mode tampilan *Grid* (preview kartu dokumen) dan *List* (tabel Google Drive).
2. **Editor Dalam**:
   - Menggunakan `@blocknote/react` (Notion-style block editor) dengan dukungan perintah garis miring `/`.
   - Menggunakan tabel `content_items` di Supabase dengan `publish_at: null` dan `source: "request"` untuk naskah request mandiri.
   - Panel samping thread komentar memungkinkan tim dan leader berdiskusi per kalimat atau per hook.
   - Terdapat tombol **"Kirim ke QC"** di header untuk langsung mengoper naskah ke antrean Quality Control saat draf selesai.

---

## 5. Skema Database Rekomendasi (Opsional untuk Supabase Remote)

Jika ingin memigrasikan data QC dari state lokal ke database Supabase permanen, Anda dapat menjalankan SQL berikut:

```sql
create type public.qc_type as enum ('desain', 'video', 'naskah');
create type public.qc_status as enum ('menunggu', 'revisi', 'acc', 'ditolak');

create table public.qc_submissions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid references public.teams(id),
  creator_id uuid references public.profiles(id) on delete set null,
  title text not null,
  type public.qc_type not null,
  platform text not null default 'instagram',
  file_url text not null,
  preview_url text,
  naskah_id uuid references public.content_items(id) on delete set null,
  notes text not null default '',
  status public.qc_status not null default 'menunggu',
  score numeric(5,2),
  rubric jsonb not null default '[]',
  annotations jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.qc_submissions enable row level security;
create policy qc_read on public.qc_submissions for select to authenticated using (true);
create policy qc_write on public.qc_submissions for all to authenticated using (true);
```
