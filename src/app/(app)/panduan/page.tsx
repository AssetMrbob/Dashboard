import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Panduan KPI" };

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="card p-5 space-y-2">
      <h2 className="font-bold text-lg">{judul}</h2>
      <div className="text-sm space-y-2 leading-relaxed">{children}</div>
    </section>
  );
}

export default function PanduanPage() {
  return (
    <div className="space-y-4 max-w-3xl">
      <PageHeader title="Panduan KPI" subtitle="Cara skor dihitung, arti status, dan alur pengisian." />

      <Bagian judul="Cara skor dihitung">
        <p><b>Skor indikator</b> = Realisasi ÷ Target × 100. Skor boleh lebih dari 100.</p>
        <p><b>Skor akhir indikator</b> = Skor × Bobot ÷ 100.</p>
        <p><b>Skor KPI</b> = jumlah semua skor akhir, dibulatkan 1 angka desimal.</p>
        <p>Indikator <b>makin kecil makin baik</b> (mis. jumlah revisi) dengan target 0: realisasi 0 mendapat skor 100, realisasi lebih dari 0 mendapat skor 0.</p>
        <p>Indikator yang belum diisi dihitung 0, tetapi bobotnya tetap ada.</p>
      </Bagian>

      <Bagian judul="Grade (untuk rapor)">
        <ul className="list-disc pl-5">
          <li>A: skor 93 ke atas</li>
          <li>B: skor 82 sampai 92</li>
          <li>C: skor 70 sampai 81</li>
          <li>Di bawah 70: tanpa grade</li>
        </ul>
      </Bagian>

      <Bagian judul="Ketepatan waktu project">
        <ul className="list-disc pl-5">
          <li><b>Intime</b> (nilai 1): selesai 2 hari atau lebih sebelum deadline.</li>
          <li><b>Ontime</b> (nilai 0,5): selesai 1 hari sebelum deadline.</li>
          <li><b>Overtime</b> (nilai 0): selesai di hari deadline atau lewat.</li>
        </ul>
      </Bagian>

      <Bagian judul="Alur pengisian realisasi">
        <ol className="list-decimal pl-5">
          <li>Leader atau Bayu mengisi target KPI di halaman Target KPI.</li>
          <li>Pemilik KPI mengisi realisasi dan link bukti di KPI Scorecard, lalu menekan Ajukan.</li>
          <li>Leader tim (atau Bayu) memeriksa di Validasi KPI: validasi, atau tolak dengan alasan.</li>
          <li>Realisasi yang sudah valid terkunci dan dihitung di Leaderboard. Bila ditolak, perbaiki lalu ajukan lagi.</li>
        </ol>
        <p>Leader tidak bisa memvalidasi realisasinya sendiri; itu dilakukan Bayu.</p>
      </Bagian>

      <Bagian judul="Arti status">
        <ul className="list-disc pl-5">
          <li><b>Menunggu validasi</b>: sudah diajukan, belum diperiksa.</li>
          <li><b>Valid</b>: sudah diperiksa dan dihitung di Leaderboard.</li>
          <li><b>Ditolak</b>: perlu diperbaiki, alasan ada di Validasi KPI.</li>
        </ul>
      </Bagian>

      <Bagian judul="Sumber indikator">
        <p>Tiap indikator punya sumber: Otomatis, Semi-otomatis, Manual, atau Dikosongkan. Saat ini semua indikator masih diisi manual; penghitungan otomatis dari To-do dan Project menyusul.</p>
      </Bagian>
    </div>
  );
}
