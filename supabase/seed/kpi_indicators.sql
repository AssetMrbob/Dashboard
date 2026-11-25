-- =====================================================================
-- Seed target KPI (BLUEPRINT bagian 5) — jalankan SETELAH 10 akun dibuat.
-- Diisi ke periode 15 Sep–12 Okt 2026, lalu disalin maju ke semua periode
-- berikutnya yang masih kosong. Aman dijalankan ulang (idempotent).
-- =====================================================================
with src(nickname, sort_order, name, weight, target, unit, direction, source, rule) as (values
  ('Cindy', 1, 'Naskah IG dealdone (grafis + reels)', 15, 34, 'angka', 'max', 'otomatis', 'Kalender: platform IG, status Naskah ACC'),
  ('Cindy', 2, 'Naskah TikTok dealdone', 15, 18, 'angka', 'max', 'otomatis', 'Kalender: platform TikTok, status Naskah ACC'),
  ('Cindy', 3, 'Ide konten baru / trend (min 1/minggu)', 10, 4, 'angka', 'max', 'otomatis', 'Tanda "Ide baru / Trend"'),
  ('Cindy', 4, 'Creative campaign lolos approval', 5, 1, 'angka', 'max', 'otomatis', 'Target Mingguan jenis Campaign disetujui leader'),
  ('Cindy', 5, 'Konten berkualitas avg views ≥17k (IG 60%, TikTok 40%)', 10, 100, '%', 'max', 'otomatis', 'Rata-rata dari performa konten'),
  ('Cindy', 6, 'Hook retention 3 detik ≥30%', 10, 31, 'angka', 'max', 'semi_otomatis', 'Performa konten; jika tidak otomatis, isi manual di performa konten'),
  ('Cindy', 7, 'Konten viral (IG >30K, TikTok >100K views)', 10, 6, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Cindy', 8, 'Min. 20 akun berkomentar per posting', 5, 90, 'angka', 'max', 'semi_otomatis', 'Komentar dari API, dicek leader'),
  ('Cindy', 9, 'Kedisiplinan project', 10, 100, '%', 'max', 'otomatis', 'Tanggal selesai vs deadline'),
  ('Cindy', 10, 'Daily report terisi', 10, 20, 'angka', 'max', 'otomatis', 'Jumlah hari kirim laporan'),
  ('Bayu', 1, 'Rata-rata KPI seluruh divisi', 20, 93, '%', 'max', 'otomatis', 'Rata-rata skor tim'),
  ('Bayu', 2, 'Pertumbuhan follower bersih ≥10% vs tahun lalu', 10, 990, 'angka', 'max', 'semi_otomatis', 'Instagram saja'),
  ('Bayu', 3, 'Engagement rate rata-rata', 5, 7, '%', 'max', 'semi_otomatis', 'IG otomatis, TikTok manual'),
  ('Bayu', 4, 'Konten takedown/teguran', 5, 0, 'angka', 'min', 'otomatis', 'Status Takedown di kalender'),
  ('Bayu', 5, 'Winning content sosmed', 10, 6, 'angka', 'max', 'otomatis', 'Konten viral seluruh akun'),
  ('Bayu', 6, 'Winning content marketing (iklan)', 15, 1, 'angka', 'max', 'manual', 'Manual + link iklan'),
  ('Bayu', 7, 'Event marketing terlaksana', 5, 1, 'angka', 'max', 'manual', 'Manual'),
  ('Bayu', 8, 'Ide campaign lintas divisi dieksekusi', 5, 1, 'angka', 'max', 'semi_otomatis', 'Target Mingguan jenis Campaign'),
  ('Bayu', 9, 'Sesi coaching/mentoring', 10, 5, 'angka', 'max', 'manual', 'Manual'),
  ('Bayu', 10, 'Pemenuhan target produksi konten', 15, 90, '%', 'max', 'otomatis', 'Terjadwal vs published'),
  ('Bayu', 11, 'Inisiatif SOP/workflow', 0, 1, 'angka', 'max', 'manual', 'Manual'),
  ('Dewi', 1, 'Pertumbuhan follower bersih ≥10%', 20, 990, 'angka', 'max', 'semi_otomatis', 'Instagram saja'),
  ('Dewi', 2, 'Konten dengan ER ≥4%', 20, 100, '%', 'max', 'otomatis', 'Performa konten'),
  ('Dewi', 3, 'Winning content seluruh tim', 15, 6, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Dewi', 4, 'Tidak ada konten takedown', 10, 100, '%', 'max', 'otomatis', 'Status Takedown'),
  ('Dewi', 5, 'Ide kreatif tim (2 ide, 1 dieksekusi)', 15, 2, 'angka', 'max', 'semi_otomatis', 'Target Mingguan Campaign'),
  ('Dewi', 6, 'Kerja sama sesuai campaign bulanan', 10, 100, '%', 'max', 'manual', 'Manual + daftar collab/medpart'),
  ('Dewi', 7, 'Sesi coaching/feedback tim', 10, 2, 'angka', 'max', 'manual', 'Manual'),
  ('Mario', 1, 'Maintenance akun: upload harian, min 15 story/hari', 15, 100, '%', 'max', 'semi_otomatis', 'Posting dari kalender + jumlah story dari IG API (ditarik tiap hari)'),
  ('Mario', 2, 'Pertumbuhan follower IG', 10, 990, 'angka', 'max', 'otomatis', 'IG API'),
  ('Mario', 3, 'Penambahan likes TikTok', 10, 100000, 'angka', 'max', 'semi_otomatis', 'Usulan dari likes video TikTok di Metricool'),
  ('Mario', 4, 'Posting IG dengan ER ≥4%', 5, 26, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Mario', 5, 'Avg views Instagram ≥17k', 15, 100, '%', 'max', 'otomatis', 'Performa konten'),
  ('Mario', 6, 'Avg views TikTok ≥17k', 15, 100, '%', 'max', 'semi_otomatis', 'Performa konten (TikTok manual)'),
  ('Mario', 7, 'Konten viral', 10, 6, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Mario', 8, 'Report harian akun + to-do', 15, 20, 'angka', 'max', 'otomatis', 'Laporan Harian'),
  ('Mario', 9, 'Evaluasi konten 2x/periode + 2 ide baru', 5, 2, 'angka', 'max', 'manual', 'Manual (link PPT) + tanda "Ide baru / Trend"'),
  ('Zakki', 1, 'Konten grafis dealdone', 15, 22, 'angka', 'max', 'otomatis', 'Kalender: format Grafis/Carousel, PIC Eksekutor Zakki, Konten ACC'),
  ('Zakki', 2, 'Thumbnail IG dealdone', 15, 12, 'angka', 'max', 'otomatis', 'Status Thumbnail = Ready'),
  ('Zakki', 3, 'Request selesai ontime', 10, 100, '%', 'max', 'otomatis', 'To-do kategori Request vs deadline'),
  ('Zakki', 4, 'Ide visual/trend baru', 10, 2, 'angka', 'max', 'otomatis', 'Tanda "Ide baru / Trend" PIC Zakki'),
  ('Zakki', 5, 'Konten IG ER ≥4%', 5, 17, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Zakki', 6, 'Konten grafis viral', 10, 4, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Zakki', 7, 'Visual impact (save + share ≥30)', 5, 17, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Zakki', 8, 'Kedisiplinan project', 10, 100, '%', 'max', 'otomatis', 'Tanggal selesai vs deadline'),
  ('Zakki', 9, 'Akurasi revisi (maks 1 revisi/desain)', 10, 93, '%', 'max', 'dikosongkan', 'Dikosongkan sementara'),
  ('Zakki', 10, 'Daily report', 10, 20, 'angka', 'max', 'otomatis', 'Jumlah hari kirim laporan'),
  ('Sulton', 1, 'Video IG dealdone', 15, 12, 'angka', 'max', 'otomatis', 'Kalender: format Reels/Video, PIC Sulton, Konten ACC'),
  ('Sulton', 2, 'Video TikTok dealdone', 15, 18, 'angka', 'max', 'otomatis', 'Kalender: platform TikTok'),
  ('Sulton', 3, 'Request selesai ontime', 10, 100, '%', 'max', 'otomatis', 'To-do kategori Request vs deadline'),
  ('Sulton', 4, 'Ide editing/trend baru', 10, 2, 'angka', 'max', 'otomatis', 'Tanda "Ide baru / Trend" PIC Sulton'),
  ('Sulton', 5, 'Konten berkualitas avg views ≥17k (IG 60%, TikTok 40%)', 10, 100, '%', 'max', 'otomatis', 'Rata-rata dari performa konten'),
  ('Sulton', 6, 'Konten viral', 10, 4, 'angka', 'max', 'otomatis', 'Performa konten'),
  ('Sulton', 7, 'Penyelesaian project intime', 10, 100, '%', 'max', 'otomatis', 'Tanggal selesai vs deadline'),
  ('Sulton', 8, 'Akurasi revisi teknis', 10, 95, '%', 'max', 'dikosongkan', 'Dikosongkan sementara'),
  ('Sulton', 9, 'Daily report', 10, 20, 'angka', 'max', 'otomatis', 'Jumlah hari kirim laporan'),
  ('Ilham', 1, 'Konten iklan siap upload dari tim', 15, 6, 'angka', 'max', 'semi_otomatis', 'To-do/project jenis Iklan tim Marketing'),
  ('Ilham', 2, 'Winning content / winning ads', 20, 1, 'angka', 'max', 'manual', 'Manual + link iklan dan CTR'),
  ('Ilham', 3, 'Event/campaign marketing dieksekusi', 15, 3, 'angka', 'max', 'semi_otomatis', 'Target Mingguan Campaign'),
  ('Ilham', 4, 'Sesi evaluasi performa ads & creative', 15, 1, 'angka', 'max', 'manual', 'Manual'),
  ('Ilham', 5, 'Pengembangan skill tim', 10, 100, '%', 'max', 'manual', 'Manual'),
  ('Ilham', 6, 'Naskah konten marketing', 10, 100, '%', 'max', 'semi_otomatis', 'To-do jenis Naskah'),
  ('Ilham', 7, 'Lead campaign ≥200 per periode', 15, 200, 'angka', 'max', 'manual', 'Manual'),
  ('Reni', 1, 'Naskah iklan dealdone', 20, 6, 'angka', 'max', 'otomatis', 'To-do "Naskah Iklan" disetujui leader'),
  ('Reni', 2, 'Naskah YouTube dealdone', 10, 4, 'angka', 'max', 'otomatis', 'To-do "Naskah YouTube" disetujui leader'),
  ('Reni', 3, 'Request selesai ontime', 10, 100, '%', 'max', 'otomatis', 'To-do kategori Request vs deadline'),
  ('Reni', 4, 'Ide marketing (iklan/campaign/event)', 10, 2, 'angka', 'max', 'semi_otomatis', 'Target Mingguan Campaign/Ide'),
  ('Reni', 5, 'Akurasi revisi', 5, 90, '%', 'max', 'dikosongkan', 'Dikosongkan sementara'),
  ('Reni', 6, 'Winning content (iklan CTR >1%)', 15, 1, 'angka', 'max', 'manual', 'Manual + link iklan dan CTR'),
  ('Reni', 7, 'Evaluasi & optimasi konten/campaign', 10, 100, '%', 'max', 'manual', 'Manual + link laporan'),
  ('Reni', 8, 'Penyelesaian project intime', 10, 100, '%', 'max', 'otomatis', 'H-2 = 1, H-1 = 0,5, H-0 = 0'),
  ('Reni', 9, 'Lead campaign ≥200', 10, 200, 'angka', 'max', 'manual', 'Manual'),
  ('Amar', 1, 'Video iklan dealdone', 20, 6, 'angka', 'max', 'otomatis', 'To-do "Video Iklan" disetujui leader'),
  ('Amar', 2, 'Video YouTube dealdone', 15, 4, 'angka', 'max', 'otomatis', 'To-do "Video YouTube" disetujui leader'),
  ('Amar', 3, 'Request selesai ontime', 10, 100, '%', 'max', 'otomatis', 'To-do kategori Request vs deadline'),
  ('Amar', 4, 'Ide editing/trend baru', 10, 2, 'angka', 'max', 'semi_otomatis', 'Tanda "Ide baru / Trend" di to-do'),
  ('Amar', 5, 'Winning content (iklan CTR >1%)', 15, 1, 'angka', 'max', 'manual', 'Manual + link iklan dan CTR'),
  ('Amar', 6, 'Penyelesaian project intime', 10, 90, '%', 'max', 'otomatis', 'Tanggal selesai vs deadline'),
  ('Amar', 7, 'Akurasi revisi', 15, 80, '%', 'max', 'dikosongkan', 'Dikosongkan sementara'),
  ('Amar', 8, 'File tertata (final, raw, project file)', 5, 100, '%', 'max', 'manual', 'Manual, dinilai leader'),
  ('Alin', 1, 'Desain request dealdone', 35, 30, 'angka', 'max', 'otomatis', 'To-do "Desain" disetujui leader'),
  ('Alin', 2, 'Thumbnail YouTube dealdone', 0, 4, 'angka', 'max', 'otomatis', 'To-do "Thumbnail YouTube"'),
  ('Alin', 3, 'Request selesai ontime', 10, 100, '%', 'max', 'otomatis', 'To-do kategori Request vs deadline'),
  ('Alin', 4, 'Ide visual/trend baru', 20, 2, 'angka', 'max', 'semi_otomatis', 'Tanda "Ide baru / Trend" di to-do'),
  ('Alin', 5, 'Referensi desain harian ke leader', 10, 20, 'angka', 'max', 'semi_otomatis', 'Dicentang di Laporan Harian, dicek leader'),
  ('Alin', 6, 'Kedisiplinan project', 10, 100, '%', 'max', 'otomatis', 'Tanggal selesai vs deadline'),
  ('Alin', 7, 'Penurunan major revision', 15, 100, '%', 'max', 'dikosongkan', 'Dikosongkan sementara')
)
insert into public.kpi_indicators
  (user_id, period_id, sort_order, name, weight, target, unit, direction, source, rule)
select p.id, (select id from public.periods where start_date = '2026-09-15'),
       s.sort_order, s.name, s.weight, s.target, s.unit,
       s.direction::public.kpi_direction, s.source::public.kpi_source, s.rule
from src s
join public.profiles p on p.nickname = s.nickname
on conflict (user_id, period_id, name) do nothing;

-- Salin maju periode demi periode.
do $$
declare prev uuid; cur record;
begin
  for cur in select id from public.periods order by start_date loop
    if prev is not null then
      perform public.copy_kpi_indicators(prev, cur.id);
    end if;
    prev := cur.id;
  end loop;
end $$;
