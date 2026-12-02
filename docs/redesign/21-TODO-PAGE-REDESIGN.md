# DOKUMENTASI TEKNIS: REDESIGN HALAMAN TO-DO (PHASE 07 + 07A)

> **STATUS: PRATINJAU TERISOLASI — PENDING PERSETUJUAN VISUAL (Phase 07A)**
> Tanggal: 30 November 2026
> Branch: `desain/spv-v3-refinements`
> Jalur Isolasi: `/preview-dashboard/todo-v3`
> Rute Produksi: `/todo` (TIDAK DIUBAH)
> Otoritas Visual: SPV V3 Design System (`/preview-dashboard/spv-v3`)

---

## 1. INVENTARIS FITUR EKSISTING (AUDIT HALAMAN /todo)

### 1.1 Server Component: `src/app/(app)/todo/page.tsx`

| Fitur | Detail | Peran |
|---|---|---|
| Autentikasi | `getMe()` — redirect ke login jika tidak terautentikasi | Semua |
| Role check | `isLeaderOrAdmin(profile)` menentukan `canSwitch` | SPV/Leader/Member |
| Member switcher | Leader/SPV dapat melihat to-do anggota lain via `?u=userId` | Leader, SPV |
| Date filter | URL param `?d=YYYY-MM-DD` menentukan tanggal yang dilihat | Semua |
| carry_over_todos | RPC otomatis memindahkan to-do belum selesai ke hari ini | Member (diri sendiri) |
| To-do query | SELECT `todos` di tanggal target, diurutkan status/jam/order | Semua |
| Output types | SELECT dari `output_types` per `team_id` anggota target | Semua |
| Kategori historis | SELECT 200 kategori terakhir user sebagai saran | Semua |
| Pending ACC | SELECT `todos` menunggu persetujuan dari seluruh anggota tim | Leader, SPV |
| Projects | SELECT dari `projects` untuk panel Target Mingguan | Semua |
| focusApproval | Scroll otomatis ke seksi ACC saat `?approval=1` | Leader, SPV |
| Output type defaults | 12 jenis output bawaan digabung dengan data database | Semua |
| Kategori defaults | 11 kategori bawaan digabung dengan kategori historis user | Semua |

### 1.2 Client Component: `src/app/(app)/todo/todo-board.tsx`

| Fitur | Fungsi | Implementasi |
|---|---|---|
| Tab navigasi tanggal | Hari Ini / Besok / Tanggal Lain | `date` state via URL param |
| Navigasi prev/next | Tombol ◀ ▶ ubah tanggal | `go({ d: addDays(date, ±1) })` |
| Arsip Kalender | Modal kalender bulanan riwayat to-do | `TodoCalendarArchive` |
| Tombol Tambah To-do | Fokus ke baris input baru | `setShowNew(true)` |
| Tambah to-do (desktop) | Input inline pada baris tabel kosong | `supabase.insert()` |
| Tambah to-do (mobile) | Form input di bawah daftar kartu | `supabase.insert()` |
| Edit judul | Input inline langsung pada sel tabel/kartu | `supabase.update(title)` |
| Edit jam mulai | Time picker | `supabase.update(start_time)` |
| Edit kategori | CustomDropdown + daftarkan baru | `supabase.update(category)` |
| Daftarkan kategori baru | Tambah sesi-lokal, server call opsional | `handleRegisterCategory()` |
| Edit jenis output | CustomDropdown + daftarkan baru | `supabase.update(output_type)` |
| Daftarkan output type | Insert ke `output_types` via Server Action | `registerOutputTypeAction()` |
| Edit progress | Slider 0–100% (step 10) | `supabase.update(progress)` |
| Edit deadline | Date picker | `supabase.update(deadline)` |
| Centang selesai | Toggle `done` + `done_at` | `supabase.update(done)` |
| Edit catatan | Textarea di baris detail | `supabase.update(notes)` |
| Tandai ide baru | Checkbox `is_idea` | `supabase.update(is_idea)` |
| Hapus to-do | Konfirmasi + optimistic delete | `supabase.delete()` |
| Expand detail baris | Tombol Maximize2 buka panel bawah | State lokal `openId` |
| Sortir kolom | Klik header tabel untuk sort | `useSort()` hook |
| Status chips | Badge: Menunggu ACC / ACC / Ditolak / Ide / Dipindah | Computed dari `Todo` |
| Deadline tone | Warna merah/amber jika lewat/mau habis | `deadlineTone()` |
| Approve/reject | Tombol Setujui/Tolak di panel ACC | `supabase.update(approval)` |
| Optimistic UI | Update state lokal sebelum konfirmasi server | `useState` + rollback |
| Rollback error | Kembalikan data jika server error | `insertAt()` helper |
| Panel Target Mingguan | `ProjectBoard` di bawah daftar to-do | Props pass-through |
| Arsip kalender | `TodoCalendarArchive` modal | `getArchiveMonthTodosAction` |
| Member switcher | Chip avatar untuk navigasi antar-anggota | URL param `?u=userId` |
| canEdit logic | `isOwn || me.role !== "member"` | Role-based |
| focusApproval scroll | Auto-scroll ke seksi ACC | URL param `?approval=1` |

### 1.3 Server Actions: `src/app/(app)/todo/actions.ts`

| Action | Fungsi | Mutasi |
|---|---|---|
| `registerOutputTypeAction()` | Insert `output_types` untuk tim | INSERT |
| `getArchiveMonthTodosAction()` | SELECT `todos` per bulan-tahun | SELECT only |

---

## 2. CHECKLIST PRESERVASI FITUR

| # | Fitur Eksisting | Implementasi di todo-v3 | Status Pratinjau |
|---|---|---|---|
| F-01 | Autentikasi wajib | `getMe()` + redirect `/login` | ✅ |
| F-02 | Role guard Leader/SPV | `isLeaderOrAdmin()` check | ✅ |
| F-03 | Member switcher (Leader/SPV) | Chip avatar, navigasi `?u=uid` | ✅ |
| F-04 | Date filter (Hari Ini/Besok/Lain) | Tab navigation identik | ✅ |
| F-05 | Navigasi hari prev/next | Tombol ◀ ▶ | ✅ |
| F-06 | Arsip kalender modal | `TodoCalendarArchive` komponen sama | ✅ |
| F-07 | Daftar to-do berurutan | ORDER: done, start_time, sort_order | ✅ |
| F-08 | Sortir kolom klik header | `useSort()` hook + `SortTh` | ✅ |
| F-09 | Centang selesai | DoneBox komponen | ✅ (read-only di pratinjau) |
| F-10 | Edit judul inline | Input inline identik | ✅ (read-only di pratinjau) |
| F-11 | Edit jam mulai | Time picker | ✅ (read-only di pratinjau) |
| F-12 | Edit kategori (dropdown) | `CustomDropdown` komponen sama | ✅ (read-only di pratinjau) |
| F-13 | Daftarkan kategori baru | Dinonaktifkan di pratinjau | ⚠️ READ-ONLY |
| F-14 | Edit jenis output (dropdown) | `CustomDropdown` komponen sama | ✅ (read-only di pratinjau) |
| F-15 | Daftarkan output type baru | Dinonaktifkan di pratinjau | ⚠️ READ-ONLY |
| F-16 | Slider progress (0–100%) | Slider identik | ✅ (read-only di pratinjau) |
| F-17 | Edit deadline | Date picker | ✅ (read-only di pratinjau) |
| F-18 | Catatan to-do | Textarea di panel detail | ✅ (read-only di pratinjau) |
| F-19 | Tandai ide baru/trend | Checkbox is_idea | ✅ (read-only di pratinjau) |
| F-20 | Hapus to-do | Dinonaktifkan di pratinjau | ⚠️ READ-ONLY |
| F-21 | Panel menunggu ACC | `ApprovalPanel` komponen | ✅ |
| F-22 | Tombol Setujui/Tolak | Dinonaktifkan di pratinjau (tooltip) | ⚠️ READ-ONLY |
| F-23 | focusApproval scroll | URL `?approval=1` | ✅ |
| F-24 | Status chips (badge) | `StatusChips` komponen | ✅ |
| F-25 | Deadline tone (warna) | `deadlineTone()` helper identik | ✅ |
| F-26 | Optimistic UI | Tidak diperlukan (pratinjau read-only) | N/A |
| F-27 | Panel Target Mingguan | Tidak disertakan di pratinjau | ⚠️ PENDING |
| F-28 | carry_over_todos | TIDAK DIPANGGIL (read-only) | ✅ Aman |
| F-29 | Error state | Pesan inline `setNotice()` | ✅ |
| F-30 | Tambah to-do | Dinonaktifkan di pratinjau | ⚠️ READ-ONLY |

> [!NOTE]
> F-27 (Panel Target Mingguan / `ProjectBoard`) tidak disertakan di rute pratinjau karena memerlukan komponen `ProjectBoard` yang memiliki mutasi internalnya sendiri. Fitur ini dipertahankan penuh di `/todo` asli dan dapat ditambahkan ke pratinjau setelah audit keamanan tersendiri.

---

## 3. TATA LETAK REDESIGN

### 3.1 Arsitektur Halaman (Phase 07A)

```
/preview-dashboard/todo-v3
│
├── [Server] page.tsx
│   ├── getMe() + isLeaderOrAdmin() guard
│   ├── loadTodoV3() — read-only loader
│   ├── ?tema=gelap → data-spv3="dark" dark mode
│   └── <TodoV3Board isLive={true} ... />
│
└── [Client] todo-v3-board.tsx (Phase 07A — Notion table preserved)
    ├── ReadOnlyBanner        — banner indikator mode pratinjau
    ├── Notice toast          — umpan balik aksi yang diblokir (AnimatePresence)
    ├── MetricCards           — 3 kartu: Total Tugas / Selesai / Belum Selesai
    ├── Progress bar card     — "Progres hari ini — X/Y · Z%"
    ├── Member switcher chips — Leader/SPV: pilih anggota
    ├── ApprovalPanel         — antrian menunggu ACC
    ├── DateNav               — tab + arsip kalender + prev/next
    ├── Desktop Table         — Notion-style 8 kolom (sortable, inline editing disabled)
    │   ├── ✓ (DoneBox) | Tugas | Jam | Kategori | Jenis Output | Progress | Deadline | Aksi
    │   ├── Quick entry row "Ketik tugas lalu tekan Enter" (disabled di isLive)
    │   ├── "+ Tambah tugas" tombol terpusat di bawah tabel (disabled di isLive)
    │   └── Summary footer "X dari Y selesai"
    └── Mobile Card List      — kartu expandable per to-do (< md breakpoint)
```

### 3.2 Perbaikan Desain dari Halaman /todo Lama (Phase 07A)

| Area | Halaman /todo Lama | todo-v3 Phase 07A |
|---|---|---|
| Design system | Token lama (kobalt, hijau, merah CSS) | Token SPV V3 (`--s3-*`) Turkish Blue |
| Cards | Kelas `card` lama | `.s3-surface` (radius 20px, solid) |
| Progress bar | Div lebar penuh warna kobalt | Gradient dengan transisi 500ms |
| **Metric cards** | **Tidak ada** | **3 kartu: Total / Selesai / Belum Selesai** |
| **Progress card** | **Tidak ada** | **Full-width "Progres hari ini — X/Y · Z%"** |
| **Dark mode** | **Tidak ada** | **`?tema=gelap` → `data-spv3="dark"`** |
| Status chips | Kelas `chip` lama | `Pill` komponen SPV V3 |
| Read-only mode | Tidak ada | `isLive` prop + banner + tooltip |
| Tombol aksi | Kelas `btn-primary` lama | `--s3-action` token konsisten |
| Member chips | Kelas campuran lama | Token `--s3-action` / `--s3-border` |
| Animation | Tidak ada | `motion/react` AnimatePresence |
| Tabel Notion | Sudah ada (8 kolom) | **Dipertahankan persis** (Phase 07A — tidak diganti) |

---

## 4. ARSITEKTUR DATA (READ-ONLY PREVIEW)

```
[ Supabase Auth (cookie session) ]
        │
        ▼
[ Middleware: updateSession() — refresh session, NO mutation ]
        │
        ▼
[ Server Component: getMe() → isLeaderOrAdmin() check ]
        │
        ▼
[ loadTodoV3(supabase, profile, userId, date) ]
  ├── todos.select(*).eq(user_id).eq(date)   — READ-ONLY ✅
  ├── output_types.select(*)                 — READ-ONLY ✅
  ├── todos.select(category)                 — READ-ONLY ✅
  ├── todos.select(*) WHERE approval=menunggu — READ-ONLY ✅
  └── projects.select(PROJECT_FIELDS)        — READ-ONLY ✅
        │
        ▼ (NO carry_over_todos ✅)
[ TodoV3Board isLive={true} ]
  — Semua mutasi diblokir (readOnlyGuard)
  — Tombol aksi tampil tapi dinonaktifkan
  — Tooltip menjelaskan batasan read-only
```

---

## 5. KEAMANAN READ-ONLY

| Pemeriksaan | Status | Bukti |
|---|---|---|
| carry_over_todos tidak dipanggil | ✅ | `loadTodoV3` — grep: 0 hasil mutasi |
| `supabase.insert()` tidak dipanggil | ✅ | Grep seluruh file baru: 0 hasil |
| `supabase.update()` tidak dipanggil | ✅ | Grep seluruh file baru: 0 hasil |
| `supabase.delete()` tidak dipanggil | ✅ | Grep seluruh file baru: 0 hasil |
| Tombol Tambah To-do dinonaktifkan | ✅ | `isLive && !showAddButton` |
| Tombol Hapus dinonaktifkan | ✅ | `canEdit = !isLive` |
| Tombol Setujui/Tolak dinonaktifkan | ✅ | `isLive ? tooltip : buttons` |
| readOnlyGuard() mencegat semua mutasi | ✅ | Guard di `add()`, `patch()`, `remove()`, `decide()` |
| Service role key tidak digunakan | ✅ | Hanya anon key dari `.env.local` |
| RLS Supabase aktif | ✅ | Semua query via authenticated session |

> [!WARNING]
> Perlindungan read-only saat ini bersifat **application-level**. Perlindungan database-enforced (RLS GRANT) untuk anon key sudah ada melalui kebijakan RLS Supabase yang berlaku untuk operasi INSERT/UPDATE/DELETE — namun ini belum diverifikasi secara eksplisit karena memerlukan login aktif.

---

## 6. IZIN BERBASIS PERAN (ROLE-BASED PERMISSIONS)

| Kapabilitas | Super Admin (Bayu) | Leader | Member |
|---|---|---|---|
| Akses rute pratinjau | ✅ | ✅ | ❌ (redirect /login) |
| Lihat to-do sendiri | ✅ | ✅ | ❌ (tidak akses pratinjau) |
| Lihat to-do anggota lain | ✅ | ✅ | N/A |
| Member switcher chips | ✅ | ✅ | N/A |
| Panel menunggu ACC | ✅ | ✅ | N/A |
| focusApproval scroll | ✅ | ✅ | N/A |
| Mutasi (add/edit/hapus) | ❌ Diblokir isLive | ❌ Diblokir isLive | N/A |
| Approve/Reject | ❌ Diblokir isLive | ❌ Diblokir isLive | N/A |

---

## 7. HASIL PENGUJIAN

### 7.1 TypeScript Typecheck
```
npx tsc --noEmit → Exit code 0 (0 errors)
```
> Fix Phase 07A: `today: string` explicit type pada `tests/todo-v3-preview.test.ts` mencegah literal comparison error.

### 7.2 ESLint
```
npm run lint → 0 errors, 132 warnings (baseline — 0 warning baru dari Phase 07A)
```
> Fix Phase 07A:
> - Hapus import `vi` dan `beforeEach` yang tidak dipakai di test file (−2 warnings)
> - Tambah `eslint-disable-next-line react-hooks/set-state-in-effect` pada 3 `useEffect` sync (pattern sama dengan `todo-board.tsx` original line 89-93)

### 7.3 Unit Tests
```
npm test → 366/366 tests passed (330 existing + 36 baru dari todo-v3-preview.test.ts)
```

| Test File | Tests | Status |
|---|---|---|
| `tests/todo-v3-preview.test.ts` (Phase 07A) | 36 | ✅ Semua pass |
| `tests/*.test.ts` lainnya (330) | 330 | ✅ 0 regresi |

**Cakupan `todo-v3-preview.test.ts`:**
- Progress / metric calculation (0%, 100%, 67%)
- Sort order (done vs undone, start_time, sort_order)
- Deadline tone (bad, warn, empty)
- Read-only guard (`isLive=true` blokir, `isLive=false` izinkan)
- canEdit logic (leader, member, isLive)
- Date tab detection (today, tomorrow, other)
- Pending approval filtering
- Output type merging (defaults + db)
- Member switcher authorization
- Date URL validation (injection prevention)

### 7.4 Production Build
```
npm run build → ✓ Compiled successfully in 7.5s
Route /preview-dashboard/todo-v3 → 12.1 kB (418 kB first load JS)
```

### 7.5 Visual Acceptance (Browser)
> ⚠️ Browser automation quota habis. Validasi visual memerlukan Owner membuka URL secara manual.

**Checklist manual Owner:**
- [ ] Jalankan `npx next dev --port 3000`
- [ ] Buka `http://localhost:3000/preview-dashboard/todo-v3`
- [ ] Login dengan akun SPV/Leader
- [ ] Verifikasi 3 kartu metric (Total Tugas, Selesai, Belum Selesai) dengan angka aktual
- [ ] Verifikasi progress bar full-width "Progres hari ini — X/Y · Z%"
- [ ] Verifikasi banner "Mode Pratinjau Read-Only" muncul
- [ ] Verifikasi tabel Notion 8 kolom: ✓ Tugas Jam Kategori Jenis-Output Progress Deadline Aksi
- [ ] Verifikasi sortir kolom (klik header)
- [ ] Verifikasi panel ACC (tooltip "dinonaktifkan" saat hover)
- [ ] Verifikasi arsip kalender modal
- [ ] Buka `?tema=gelap` → mode gelap konsisten Turkish Blue
- [ ] Mobile 390px: kartu stack, bottom nav tidak terpengaruh
- [ ] Tidak ada console error

---

## 8. KETERBATASAN YANG DIKETAHUI

| ID | Keterbatasan | Dampak | Status |
|---|---|---|---|
| L-01 | Panel Target Mingguan tidak disertakan | Fitur `ProjectBoard` pending audit | Direncanakan fase berikutnya |
| L-02 | Daftar output type baru & kategori baru dinonaktifkan | Server Action `registerOutputTypeAction` tidak dipanggil | Bydesign (read-only) |
| L-03 | Validasi visual browser belum bisa otomatis | Quota browser agent habis | Manual oleh Owner |
| L-04 | Mutation test (add/edit/delete) hanya via unit test | Tidak ada isolated test DB | Pending Phase 07 final |
| L-05 | carry_over_todos tidak dipanggil | To-do kemarin mungkin tidak tampil di "Hari Ini" | Bydesign (read-only preview) |
| L-06 | Mobile layout belum diuji di perangkat nyata | Hanya diuji via kode | Manual oleh Owner |
| L-07 | Mode gelap telah didukung | `?tema=gelap` mengaktifkan `data-spv3="dark"` | ✅ Terselesaikan di Phase 07A |

---

## 9. FILE YANG DIBUAT/DIUBAH

| File | Jenis | Deskripsi |
|---|---|---|
| `src/lib/todo-v3-loader.ts` | Baru | Server-side read-only loader, paralel queries (Phase 07) |
| `src/components/spv3/todo-v3-board.tsx` | Diubah (Phase 07A) | Notion table utuh + SPV V3 styling + 3 kartu metrik & progress bar |
| `src/app/preview-dashboard/todo-v3/page.tsx` | Diubah (Phase 07A) | Server Component + role guard + dukungan `?tema=gelap` |
| `tests/todo-v3-preview.test.ts` | Baru (Phase 07A) | 36 unit/regression tests untuk todo v3 preview |
| `docs/redesign/21-TODO-PAGE-REDESIGN.md` | Diubah | Dokumentasi teknis redesign halaman To-do |

**File TIDAK diubah:**
- `src/app/(app)/todo/page.tsx` ✅ Utuh
- `src/app/(app)/todo/todo-board.tsx` ✅ Utuh
- `src/app/(app)/todo/actions.ts` ✅ Utuh
- Database schema / RLS ✅ Tidak diubah
- KPI formula ✅ Tidak diubah

---

## 10. KOMIT GIT

| Commit | Hash | Deskripsi |
|---|---|---|
| Phase 06 | `fa56cb6` | Integrasi data riil SPV dashboard |
| Phase 06A | `8d82c37` | Matikan aksi simulasi + audit |
| Phase 06B | `6ede7d4` | Nonaktifkan Lapor Tim read-only |
| Phase 07 | `348a36d` | Todo V3 isolated read-only preview |
| **Phase 07A** | `f0a6fa5` | **Notion table preserved, SPV V3 restyled, metric cards, tema toggle** |

**Branch:** `desain/spv-v3-refinements` ✅
**Tidak ada merge ke `main`** ✅
**Tidak ada deployment produksi** ✅

---

**STOP — Phase 07A selesai (menunggu persetujuan visual Owner).**
Tidak ada implementasi Phase 08 sebelum approval diterima.
