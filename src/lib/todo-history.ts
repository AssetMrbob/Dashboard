/** Riwayat to-do periode: penyaringan dan pengelompokan murni (tanpa React/DB) supaya bisa dites. */
import type { Period, Todo } from "@/lib/types";

export const HISTORY_FIELDS =
  "id,user_id,team_id,date,title,progress,done,done_at,output_type,category,is_idea,carried_from,start_time,sort_order,work_url,created_at";
export type HistoryTodo = Pick<Todo,
  "id" | "user_id" | "team_id" | "date" | "title" | "progress" | "done" | "done_at" | "output_type" |
  "category" | "is_idea" | "carried_from" | "start_time" | "sort_order" | "work_url"> & { created_at?: string };

export const ALL = "semua";
/** Nilai pilihan "Tanpa kategori/jenis output"; memakai karakter yang tidak mungkin diketik user. */
export const NONE = "\u0000kosong";
export type HistoryStatus = "semua" | "selesai" | "belum";
export type HistoryFilter = { team: string; member: string; status: HistoryStatus; output: string; category: string; q: string };
export const EMPTY_FILTER: HistoryFilter = { team: ALL, member: ALL, status: "semua", output: ALL, category: ALL, q: "" };

const clean = (s: string | null) => s?.trim() || null;
const matchValue = (want: string, value: string | null) =>
  want === ALL || (want === NONE ? !clean(value) : clean(value)?.toLowerCase() === want.toLowerCase());

/** `skip` = filter yang diabaikan, untuk menghitung angka pada pilihan filter itu sendiri. */
export function filterHistory(rows: HistoryTodo[], f: HistoryFilter, skip: (keyof HistoryFilter)[] = []) {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const on = (k: keyof HistoryFilter) => !skip.includes(k);
  return rows.filter((t) =>
    (!on("team") || f.team === ALL || t.team_id === f.team) &&
    (!on("member") || f.member === ALL || t.user_id === f.member) &&
    (!on("status") || f.status === "semua" || t.done === (f.status === "selesai")) &&
    (!on("output") || matchValue(f.output, t.output_type)) &&
    (!on("category") || matchValue(f.category, t.category)) &&
    (!on("q") || words.every((w) => t.title.toLowerCase().includes(w))));
}

/** Urut dari hari pertama periode; dalam satu hari per anggota, lalu jam. */
export function sortHistory(rows: HistoryTodo[], nameOf: (id: string) => string) {
  return [...rows].sort((a, b) =>
    a.date.localeCompare(b.date) ||
    nameOf(a.user_id).localeCompare(nameOf(b.user_id), "id") ||
    (a.start_time ?? "99").localeCompare(b.start_time ?? "99") ||
    a.sort_order - b.sort_order || a.id.localeCompare(b.id));
}

export function groupByDate(rows: HistoryTodo[]) {
  const out: { date: string; rows: HistoryTodo[]; done: number }[] = [];
  for (const t of rows) {
    let g = out.at(-1);
    if (g?.date !== t.date) out.push((g = { date: t.date, rows: [], done: 0 }));
    g!.rows.push(t);
    if (t.done) g!.done++;
  }
  return out;
}

export const countDone = (rows: HistoryTodo[]) => rows.reduce((n, t) => n + Number(t.done), 0);

/** Pilihan unik (beda huruf besar/kecil dianggap sama) beserta jumlahnya. */
export function valueOptions(rows: HistoryTodo[], key: "output_type" | "category") {
  const seen = new Map<string, { value: string; count: number }>();
  let none = 0;
  for (const t of rows) {
    const v = clean(t[key]);
    if (!v) { none++; continue; }
    const hit = seen.get(v.toLowerCase());
    if (hit) hit.count++; else seen.set(v.toLowerCase(), { value: v, count: 1 });
  }
  return { options: [...seen.values()].sort((a, b) => a.value.localeCompare(b.value, "id")), none };
}

/** Periode yang sudah dimulai dan punya data (periode sebelum to-do pertama tidak ditampilkan). */
export function historyPeriods(periods: Period[], today: string, firstDate: string | null) {
  return periods
    .filter((p) => p.start_date <= today && (p.end_date >= today || (!!firstDate && p.end_date >= firstDate)))
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
}
