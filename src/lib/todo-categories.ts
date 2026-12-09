/** Kategori to-do bawaan; dipakai halaman To-do dan Laporan Harian. */
export const DEFAULT_CATEGORIES = [
  "Konten", "Desain Grafis", "Video Editing", "Copywriting / Naskah",
  "Riset & Ide", "Quality Control (QC)", "Administrasi",
  "Meeting & Koordinasi", "Request", "Campaign / Event", "Eksperimen / Trend",
];

import type { SupabaseClient } from "@supabase/supabase-js";

/** Gabung kategori bawaan + kategori milik user (tabel todo_categories) + yang pernah dipakai; tanpa dobel (abaikan huruf besar). */
export function mergeCategories(...lists: (string | null | undefined)[][]): string[] {
  const seen = new Set<string>(); const out: string[] = [];
  for (const list of lists) for (const raw of list) {
    const c = (raw ?? "").trim(); const k = c.toLowerCase();
    if (c && !seen.has(k)) { seen.add(k); out.push(c); }
  }
  return out;
}

/** Kategori yang disimpan user. Bila tabel belum ada / gagal, kembalikan [] agar halaman tetap jalan. */
export async function loadSavedCategories(db: SupabaseClient, userId: string): Promise<string[]> {
  const res = await db.from("todo_categories").select("name").eq("user_id", userId).order("created_at");
  return res.error ? [] : (res.data ?? []).map((r: { name: string }) => r.name);
}

/** Simpan kategori baru milik user yang login. Dobel (sudah ada) dianggap berhasil. */
export async function saveCategory(db: SupabaseClient, name: string): Promise<string | null> {
  const n = name.trim();
  if (!n) return "Nama kategori kosong.";
  const { error } = await db.from("todo_categories").insert({ name: n.slice(0, 60) });
  return error && error.code !== "23505" ? error.message : null;
}

import type { Tone } from "@/components/spv3/content-chips";
export type CategoryOption = { value:string; label:string; tone:Tone; position:number; hidden:boolean };
type SavedCategory = { name:string; label:string|null; color:Tone|null; position:number|null; hidden:boolean };
const CATEGORY_COLORS:Tone[]=["gray","brown","orange","yellow","green","blue","purple","pink","red"];
const key=(s:string)=>s.trim().toLowerCase();
export function categoryOptions(names:string[], saved:SavedCategory[]=[]):CategoryOption[]{
  const rows=new Map(saved.map(r=>[key(r.name),r]));
  return mergeCategories(names,saved.map(r=>r.name)).map((name,i)=>{
    const r=rows.get(key(name));
    let h=0;for(const ch of name)h=(h*31+ch.charCodeAt(0))>>>0;
    return {value:r?.name??name,label:r?.label??name,tone:r?.color??CATEGORY_COLORS[h%CATEGORY_COLORS.length],position:r?.position??10000+i,hidden:!!r?.hidden};
  }).sort((a,b)=>a.position-b.position);
}
export async function loadCategoryOptions(db:SupabaseClient,userId:string,used:string[]=[]):Promise<CategoryOption[]>{
  const r=await db.from("todo_categories").select("name,label,color,position,hidden").eq("user_id",userId).order("created_at");
  if(r.error)return categoryOptions(mergeCategories(DEFAULT_CATEGORIES,await loadSavedCategories(db,userId),used));
  return categoryOptions(mergeCategories(DEFAULT_CATEGORIES,used),(r.data??[]) as SavedCategory[]);
}
export async function saveCategoryOptions(db:SupabaseClient,options:CategoryOption[],ownerId?:string):Promise<string|null>{
  const p_options=options.map(o=>({name:o.value,label:o.label,color:o.tone,position:o.position,hidden:o.hidden}));
  const r=ownerId?await db.rpc("save_todo_category_options_for_user",{p_owner:ownerId,p_options}):await db.rpc("save_todo_category_options",{p_options});
  return r.error?.message??null;
}
