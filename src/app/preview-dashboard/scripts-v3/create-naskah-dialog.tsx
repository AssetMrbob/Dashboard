"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Dialog } from "@/components/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/spv3/select-field";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import type { Profile } from "@/lib/types";

/** Jenis naskah: Sosmed disimpan sebagai konten (masuk Content Calendar), Iklan sebagai naskah iklan. */
const JENIS = [
  { id: "instagram", label: "Instagram", kind: "sosmed" },
  { id: "ig_story", label: "IG Story", kind: "sosmed" },
  { id: "tiktok", label: "TikTok", kind: "sosmed" },
  { id: "youtube", label: "YouTube", kind: "sosmed" },
  { id: "iklan", label: "Iklan", kind: "iklan" },
] as const;
type JenisId = (typeof JENIS)[number]["id"];
const IKLAN_PLATFORM = [
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "youtube", label: "YouTube" },
  { value: "other", label: "Lainnya" },
];

/**
 * Tombol + dialog "Buat naskah": naskah kosong dengan judul, jenis, pillar (sosmed) dan PIC.
 * Tidak memakai template; isi naskah ditulis tim di editor.
 */
export function CreateNaskahButton({ me, members, pillars, theme, disabled }: { me: Profile; members: Profile[]; pillars: string[]; theme: "light" | "dark"; disabled?: boolean }) {
  const router = useRouter();
  const db = useMemo(() => createClient(), []);
  const lock = useRef(false);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [jenis, setJenis] = useState<JenisId>("instagram");
  const [pillar, setPillar] = useState("");
  const [pic, setPic] = useState(me.id);
  const [iklanPlatform, setIklanPlatform] = useState("instagram");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isIklan = jenis === "iklan";
  const suffix = `?mode=operasional${theme === "dark" ? "&tema=gelap" : ""}`;
  const people = members.filter((m) => m.active).map((m) => ({ value: m.id, label: m.nickname }));

  const reset = () => { setTitle(""); setJenis("instagram"); setPillar(""); setPic(me.id); setIklanPlatform("instagram"); setError(""); };

  async function buat() {
    const judul = title.trim();
    if (!judul) { setError("Isi judul naskah."); return; }
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      if (isIklan) {
        if (!me.team_id && me.role !== "super_admin") throw new Error("Akun belum punya tim.");
        const team = me.team_id ?? members.find((m) => m.id === pic)?.team_id ?? null;
        if (!team) throw new Error("Pilih PIC yang punya tim.");
        const row = { team_id: team, title: judul, platform: iklanPlatform, content: [] as unknown[] };
        let r = await db.from("ad_scripts").insert({ ...row, pic_id: pic || null }).select("id").single();
        // Kolom PIC datang dari migrasi 20261208170000; bila belum dipasang, simpan tanpa PIC.
        if (r.error && (/pic_id|permission/i.test(r.error.message ?? "") || r.error.code === "42501")) r = await db.from("ad_scripts").insert(row).select("id").single();
        if (r.error || !r.data) throw r.error ?? new Error("Naskah belum tersimpan.");
        router.push(`/preview-dashboard/scripts-v3/ads/${r.data.id}${suffix}`);
      } else {
        const r = await db.from("content_items").insert({ title: judul, platform: jenis, pillar: pillar || null, pic_id: pic || null, content: [], source: "dashboard", publish_at: null }).select("id").single();
        if (r.error || !r.data) throw r.error ?? new Error("Naskah belum tersimpan.");
        router.push(`/preview-dashboard/scripts-v3/${r.data.id}${suffix}`);
      }
      setOpen(false); reset();
    } catch (e) {
      setError(pesanError(e, "naskah.buat"));
    } finally {
      lock.current = false; setBusy(false);
    }
  }

  return (
    <>
      <Button disabled={disabled} onClick={() => { reset(); setOpen(true); }}><Plus className="size-4" />Buat naskah</Button>
      <Dialog open={open} onClose={() => { if (!busy) setOpen(false); }} title="Buat naskah" description={isIklan ? "Naskah iklan disimpan di daftar Naskah Iklan." : "Naskah sosmed disimpan ke Content Calendar (tanggal tayang bisa diisi nanti)."}>
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void buat(); }}>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Judul
              <Input autoFocus required maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul naskah" />
            </label>
            <div className="flex flex-col gap-1.5 text-[13px] font-semibold">Jenis
              <div role="radiogroup" aria-label="Jenis naskah" className="flex flex-wrap gap-1.5">
                {JENIS.map((j) => (
                  <button key={j.id} type="button" role="radio" aria-checked={jenis === j.id} onClick={() => setJenis(j.id)}
                    className={`s3-focus h-9 cursor-pointer rounded-xl border px-3 text-[13px] ${jenis === j.id ? "border-[var(--s3-action)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)] text-[var(--s3-muted)] hover:text-[var(--s3-text)]"}`}>{j.label}</button>
                ))}
              </div>
            </div>
            {isIklan ? (
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Platform iklan
                <SelectField value={iklanPlatform} onChange={setIklanPlatform} options={IKLAN_PLATFORM} ariaLabel="Platform iklan" />
              </label>
            ) : (
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">Pillar konten
                <SelectField value={pillar} onChange={setPillar} options={[{ value: "", label: "Belum ditentukan" }, ...pillars.map((p) => ({ value: p, label: p }))]} ariaLabel="Pillar konten" />
              </label>
            )}
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">PIC
              <SelectField value={pic} onChange={setPic} options={people} ariaLabel="PIC naskah" />
            </label>
            {error ? <p role="alert" className="m-0 text-[12px] text-[var(--s3-bad)]">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>Batal</Button>
              <Button type="submit" disabled={busy || !title.trim()}>{busy ? "Membuat…" : "Buat & buka"}</Button>
            </div>
          </form>
      </Dialog>
    </>
  );
}
