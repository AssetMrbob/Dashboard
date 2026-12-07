"use client";

import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Tone } from "@/components/spv3/content-chips";

/** Pengaturan opsi dropdown (urutan, warna, nama tampilan) yang dipakai bersama tim, seperti opsi select di Notion. */
export type OptionProperty = "pillar" | "format" | "script_status" | "content_status" | "thumbnail_status" | "production_status";
export type OptionSetting = { property: OptionProperty; value: string; label: string | null; color: Tone | null; position: number };

let rows: OptionSetting[] = [];
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => { rows = [...rows]; listeners.forEach((l) => l()); };

function load() {
  if (loaded || loading) return;
  loading = (async () => {
    const { data } = await createClient().from("content_option_settings").select("property,value,label,color,position");
    rows = (data ?? []) as OptionSetting[]; loaded = true; loading = null; emit();
  })().catch(() => { loading = null; });
}

export function useOptionSettings(property: OptionProperty): OptionSetting[] {
  const all = useSyncExternalStore((l) => { listeners.add(l); load(); return () => listeners.delete(l); }, () => rows, () => rows);
  return all.filter((r) => r.property === property);
}

/** Simpan sebagian baris (upsert). Optimistis; dikembalikan kalau gagal. */
export async function saveOptionSettings(next: OptionSetting[]): Promise<string | null> {
  const before = rows;
  const key = (r: OptionSetting) => `${r.property}\u0000${r.value}`;
  const map = new Map(rows.map((r) => [key(r), r]));
  next.forEach((r) => map.set(key(r), r)); rows = [...map.values()]; emit();
  const { error } = await createClient().from("content_option_settings").upsert(next, { onConflict: "property,value" });
  if (error) { rows = before; emit(); return error.message; }
  return null;
}

export async function deleteOptionSetting(property: OptionProperty, value: string): Promise<string | null> {
  const before = rows;
  rows = rows.filter((r) => !(r.property === property && r.value === value)); emit();
  const { error } = await createClient().from("content_option_settings").delete().eq("property", property).eq("value", value);
  if (error) { rows = before; emit(); return error.message; }
  return null;
}

/** Terapkan pengaturan ke daftar opsi bawaan: nama, warna, urutan. Opsi dari pengaturan yang tidak ada di bawaan ditambahkan (mis. pillar baru). */
export function applySettings<T extends { value: string; label: string; tone: Tone }>(options: T[], settings: OptionSetting[], extra = false): T[] {
  const byValue = new Map(settings.map((s) => [s.value, s]));
  const base = [...options];
  if (extra) settings.forEach((s) => { if (!base.some((o) => o.value === s.value)) base.push({ value: s.value, label: s.value, tone: s.color ?? "gray" } as T); });
  return base.map((o, i) => { const s = byValue.get(o.value); return { o: { ...o, label: s?.label ?? o.label, tone: s?.color ?? o.tone }, k: s ? s.position : 10000 + i }; })
    .sort((a, b) => a.k - b.k).map((x) => x.o);
}
