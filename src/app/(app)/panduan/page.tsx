import { PageHeader } from "@/components/page-header";
import { Calculator, Award, Clock, ShieldCheck } from "lucide-react";

export const metadata = { title: "Panduan KPI" };

function GuideSection({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-5 sm:p-6 space-y-3 shadow-xs">
      <div className="flex items-center gap-2.5 pb-2 border-b border-line">
        <div className="size-8 rounded-xl bg-kobalt-soft text-kobalt grid place-items-center shrink-0">
          <Icon className="size-4" />
        </div>
        <h2 className="font-extrabold text-base sm:text-lg text-main tracking-tight">{title}</h2>
      </div>
      <div className="text-sm leading-relaxed text-main space-y-3 pt-1">{children}</div>
    </section>
  );
}

export default function PanduanPage() {
  return (
    <div className="space-y-5 max-w-4xl">
      <PageHeader
        title="Panduan KPI"
        subtitle="Rumus perhitungan skor, standar grade rapor, ketepatan waktu project, dan alur validasi kinerja tim Creative Marketing."
        eyebrow="Pedoman & Standar Kinerja"
      />

      {/* 1. Rumus Perhitungan Skor */}
      <GuideSection title="Rumus Perhitungan Skor" icon={Calculator}>
        <p className="text-muted text-xs sm:text-sm">
          Skor dihitung secara otomatis dan proporsional berdasarkan target serta bobot yang telah ditetapkan oleh Leader atau Bayu:
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="p-4 rounded-xl bg-sunken border border-line">
            <div className="text-xs font-bold text-muted mb-1">1. Skor Indikator</div>
            <div className="font-mono text-xs font-bold text-kobalt bg-[var(--surface)] p-2 rounded-lg border border-line">
              (Realisasi ÷ Target) × 100
            </div>
            <p className="text-[11px] text-muted mt-2">
              Boleh melebihi 100 jika capaian melebihi target (*exceeding*).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-sunken border border-line">
            <div className="text-xs font-bold text-muted mb-1">2. Skor Akhir Indikator</div>
            <div className="font-mono text-xs font-bold text-kobalt bg-[var(--surface)] p-2 rounded-lg border border-line">
              Skor × (Bobot ÷ 100)
            </div>
            <p className="text-[11px] text-muted mt-2">
              Dikalikan dengan persentase bobot masing-masing indikator.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-sunken border border-line">
            <div className="text-xs font-bold text-muted mb-1">3. Total Skor KPI</div>
            <div className="font-mono text-xs font-bold text-hijau bg-[var(--surface)] p-2 rounded-lg border border-line">
              ∑ Seluruh Skor Akhir
            </div>
            <p className="text-[11px] text-muted mt-2">
              Akumulasi semua indikator, dibulatkan ke 1 angka di belakang koma.
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-kobalt-soft/40 border border-kobalt/20 text-xs text-main space-y-1 mt-2">
          <div className="font-bold text-kobalt flex items-center gap-1.5">
            <span>💡</span> Catatan Khusus Indikator Minimal (Semakin Kecil Semakin Baik):
          </div>
          <p>
            Untuk indikator seperti <em>jumlah revisi</em> atau <em>kendala</em> dengan target 0:
            Realisasi 0 bernilai skor 100. Jika realisasi &gt; 0, skor bernilai 0.
          </p>
          <p>
            Jika target lebih dari 0 (batas maksimal, mis. 5 revisi): realisasi sampai batas itu bernilai 100.
            Di atas batas, skor turun = Target ÷ Realisasi × 100. Contoh target 5: 10 revisi = 50, 20 revisi = 25.
          </p>
          <p className="text-muted">
            Indikator yang belum diisi realisasinya bernilai 0, namun bobotnya tetap diperhitungkan dalam total pembagi.
          </p>
        </div>
      </GuideSection>

      {/* 2. Standar Grade Rapor */}
      <GuideSection title="Standar Grade Rapor & Evaluasi" icon={Award}>
        <p className="text-muted text-xs sm:text-sm">
          Grade rapor periodik diklasifikasikan ke dalam 4 tingkatan standar pencapaian:
        </p>

        <div className="grid gap-2.5 sm:grid-cols-4">
          <div className="p-3.5 rounded-xl border border-hijau/20 bg-hijau-soft/30">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-black text-hijau">A</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-hijau-soft text-hijau">
                Sangat Baik
              </span>
            </div>
            <div className="text-sm font-extrabold text-main mt-2">Skor ≥ 93.0</div>
            <div className="text-[11px] text-muted mt-0.5">Melebihi ekspektasi target tim.</div>
          </div>

          <div className="p-3.5 rounded-xl border border-kobalt/20 bg-kobalt-soft/30">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-black text-kobalt">B</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-kobalt-soft text-kobalt">
                Baik
              </span>
            </div>
            <div className="text-sm font-extrabold text-main mt-2">Skor 82.0 – 92.9</div>
            <div className="text-[11px] text-muted mt-0.5">Sesuai target standar (On Track).</div>
          </div>

          <div className="p-3.5 rounded-xl border border-kunyit/20 bg-kunyit-soft/30">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-black text-kunyit-text">C</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-kunyit-soft text-kunyit-text">
                Cukup
              </span>
            </div>
            <div className="text-sm font-extrabold text-main mt-2">Skor 70.0 – 81.9</div>
            <div className="text-[11px] text-muted mt-0.5">Perlu perhatian & akselerasi.</div>
          </div>

          <div className="p-3.5 rounded-xl border border-merah/20 bg-merah-soft/30">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-black text-merah">–</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-merah-soft text-merah">
                Kurang
              </span>
            </div>
            <div className="text-sm font-extrabold text-main mt-2">Skor &lt; 70.0</div>
            <div className="text-[11px] text-muted mt-0.5">Belum memenuhi batas kelulusan minimum.</div>
          </div>
        </div>
      </GuideSection>

      {/* 3. Ketepatan Waktu Project */}
      <GuideSection title="Ketepatan Waktu Target Project (Target Mingguan)" icon={Clock}>
        <p className="text-muted text-xs sm:text-sm">
          Kecepatan dan ketepatan waktu penyelesaian project dihitung secara otomatis terhadap tanggal deadline:
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="p-3.5 rounded-xl bg-sunken border border-line">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-hijau" />
              <div className="font-extrabold text-sm text-hijau">Intime (Nilai 1.0)</div>
            </div>
            <div className="text-xs text-main font-semibold mt-1">Selesai ≥ 2 hari sebelum deadline</div>
            <p className="text-[11px] text-muted mt-1">Menuntaskan target jauh lebih awal dari tenggat waktu.</p>
          </div>

          <div className="p-3.5 rounded-xl bg-sunken border border-line">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-kobalt" />
              <div className="font-extrabold text-sm text-kobalt">Ontime (Nilai 0.5)</div>
            </div>
            <div className="text-xs text-main font-semibold mt-1">Selesai 1 hari sebelum deadline</div>
            <p className="text-[11px] text-muted mt-1">Selesai tepat waktu sebelum batas akhir.</p>
          </div>

          <div className="p-3.5 rounded-xl bg-sunken border border-line">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-merah" />
              <div className="font-extrabold text-sm text-merah">Overtime (Nilai 0.0)</div>
            </div>
            <div className="text-xs text-main font-semibold mt-1">Selesai pada hari H atau terlambat</div>
            <p className="text-[11px] text-muted mt-1">Tidak mendapat poin bonus ketepatan waktu.</p>
          </div>
        </div>
      </GuideSection>

      {/* 4. Alur Validasi */}
      <GuideSection title="Alur Pengisian & Validasi Realisasi" icon={ShieldCheck}>
        <ol className="relative space-y-3 before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-[1.5px] before:bg-line">
          {[
            {
              step: 1,
              title: "Penetapan Target",
              desc: "Leader atau Bayu menetapkan indikator, bobot, dan target KPI di halaman Target KPI pada awal periode.",
            },
            {
              step: 2,
              title: "Pengisian Realisasi & Bukti",
              desc: "Pemilik KPI mengisi realisasi capaian dan tautan bukti di halaman KPI Scorecard, kemudian menekan tombol Ajukan.",
            },
            {
              step: 3,
              title: "Pemeriksaan & Validasi",
              desc: "Leader tim (atau Bayu) memeriksa bukti di halaman Validasi KPI. Leader dapat memvalidasi langsung atau menolak dengan mencantumkan alasan perbaikan.",
            },
            {
              step: 4,
              title: "Kunci & Leaderboard",
              desc: "Realisasi yang telah berstatus Valid otomatis terkunci dan masuk ke dalam kalkulasi peringkat di Leaderboard.",
            },
          ].map((item) => (
            <li key={item.step} className="flex items-start gap-3 relative pl-1">
              <div className="size-7 rounded-full bg-kobalt text-white dark:text-black font-black text-xs grid place-items-center shrink-0 z-10 shadow-xs">
                {item.step}
              </div>
              <div className="min-w-0 flex-1 p-3 rounded-xl bg-sunken border border-line">
                <div className="font-bold text-xs sm:text-sm text-main">{item.title}</div>
                <div className="text-xs text-muted mt-0.5 leading-relaxed">{item.desc}</div>
              </div>
            </li>
          ))}
        </ol>

        <div className="p-3 rounded-xl bg-sunken text-xs text-muted border border-line mt-2">
          <strong>Perhatian:</strong> Leader tidak dapat memvalidasi realisasi KPI miliknya sendiri; validasi untuk Leader dilakukan langsung oleh Bayu.
        </div>
      </GuideSection>
    </div>
  );
}
