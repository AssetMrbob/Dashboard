import { ketepatanWaktu } from "@/lib/skor";

/**
 * Angka usulan otomatis untuk indikator KPI, dari data To-do, Project, dan Laporan Harian.
 * Hanya indikator yang aturannya jelas yang dihitung; sisanya (performa konten, IG, kalender)
 * tidak ada di sini dan tetap diisi manual. Angka ini USULAN: pemilik mengajukan, leader memvalidasi.
 */
export type Usulan = { nilai: number; info: string };

type Indikator = { id: string; name: string; source: string };
type TodoMini = {
  done: boolean; done_at: string | null; deadline: string | null; date: string;
  output_type: string | null; category: string | null; is_idea: boolean; approval: string;
};
type ProjectMini = { status: string; deadline: string | null; completed_at: string | null; archived: boolean };
type Data = {
  start: string; end: string; // periode, YYYY-MM-DD
  todos: TodoMini[]; projects: ProjectMini[]; laporanTanggal: string[]; outputTypes: string[];
};

const wib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const dalam = (d: string, a: string, b: string) => d >= a && d <= b;
const bulat = (n: number) => Math.round(n * 10) / 10;

export function usulanOtomatis(ind: Indikator, d: Data): Usulan | null {
  if (ind.source !== "otomatis" && ind.source !== "semi_otomatis") return null;
  const nama = ind.name.toLowerCase();

  // Laporan harian: jumlah hari kirim laporan di periode.
  if (/daily report|report harian|laporan harian/.test(nama)) {
    const hari = new Set(d.laporanTanggal.filter((t) => dalam(t, d.start, d.end)));
    return { nilai: hari.size, info: `${hari.size} hari kirim laporan di periode ini` };
  }

  // Ketepatan project: rata-rata nilai Intime 1 / Ontime 0,5 / Overtime 0, dalam persen.
  if (/kedisiplinan project|penyelesaian project/.test(nama)) {
    const selesai = d.projects.filter((p) => !p.archived && p.status === "selesai" && p.deadline && p.completed_at
      && dalam(wib(p.completed_at), d.start, d.end));
    if (!selesai.length) return null;
    const total = selesai.reduce((s, p) => s + ketepatanWaktu(p.deadline!, wib(p.completed_at!)), 0);
    return { nilai: bulat((total / selesai.length) * 100), info: `${selesai.length} project selesai di periode ini` };
  }

  // Request selesai ontime: to-do kategori Request yang jatuh tempo di periode.
  if (/request selesai ontime/.test(nama)) {
    const req = d.todos.filter((t) => (t.category ?? "").toLowerCase() === "request" && t.deadline && dalam(t.deadline, d.start, d.end));
    if (!req.length) return null;
    const ontime = req.filter((t) => t.done && t.done_at && wib(t.done_at) <= t.deadline!).length;
    return { nilai: bulat((ontime / req.length) * 100), info: `${ontime} dari ${req.length} request selesai tepat waktu` };
  }

  // Ide / trend baru: to-do bertanda ide di periode.
  if (/^ide\b/.test(nama) && /trend/.test(nama)) {
    const n = d.todos.filter((t) => t.is_idea && dalam(t.date, d.start, d.end)).length;
    return { nilai: n, info: `${n} to-do bertanda ide di periode ini` };
  }

  // "... dealdone" untuk jenis output yang disebut di nama indikator, disetujui leader.
  if (/dealdone/.test(nama)) {
    const jenis = d.outputTypes
      .filter((o) => nama.includes(o.toLowerCase()))
      .sort((a, b) => b.length - a.length)[0];
    if (!jenis) return null;
    const n = d.todos.filter((t) => t.done && t.output_type?.toLowerCase() === jenis.toLowerCase()
      && t.approval === "disetujui" && t.done_at && dalam(wib(t.done_at), d.start, d.end)).length;
    return { nilai: n, info: `${n} to-do "${jenis}" selesai dan disetujui leader` };
  }
  return null;
}
