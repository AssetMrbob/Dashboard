"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import type { Profile } from "@/lib/types";
import type { NaskahJenis } from "@/lib/naskah-jenis";

const JUDUL_AWAL = "Tanpa judul";

/**
 * Tombol "Buat naskah": langsung membuat naskah kosong lalu membuka editornya (tanpa pop-up).
 * Judul, platform, pillar, dan PIC diisi di editor. PIC awal = pembuatnya; jenis mengikuti filter kategori.
 */
export function CreateNaskahButton({ me, jenis, adTeamId, marketingTeamId, theme, disabled, hint }: { me: Profile; jenis: NaskahJenis; /** Tim untuk naskah iklan bila pembuatnya tidak punya tim (Super Admin). */ adTeamId: string | null; /** Tim Marketing: pemilik naskah YouTube. */ marketingTeamId: string | null; theme: "light" | "dark"; disabled?: boolean; hint?: string }) {
  const router = useRouter();
  const db = useMemo(() => createClient(), []);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const suffix = `?mode=operasional${theme === "dark" ? "&tema=gelap" : ""}`;

  async function buat() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      if (jenis === "iklan" || jenis === "youtube") {
        // YouTube ditangani tim Marketing: naskahnya milik tim Marketing, platform YouTube.
        const team = jenis === "youtube" ? (me.role === "super_admin" ? marketingTeamId : me.team_id) : (me.team_id ?? adTeamId);
        if (!team) throw new Error(jenis === "youtube" ? "Naskah YouTube dibuat oleh tim Marketing." : "Akun belum punya tim.");
        const row = { team_id: team, title: JUDUL_AWAL, platform: jenis === "youtube" ? "youtube" : "instagram", content: [] as unknown[] };
        let r = await db.from("ad_scripts").insert({ ...row, pic_id: me.id }).select("id").single();
        // Kolom PIC datang dari migrasi 20261208170000; bila belum dipasang, simpan tanpa PIC.
        if (r.error && (/pic_id|permission/i.test(r.error.message ?? "") || r.error.code === "42501")) r = await db.from("ad_scripts").insert(row).select("id").single();
        if (r.error || !r.data) throw r.error ?? new Error("Naskah belum tersimpan.");
        router.push(`/preview-dashboard/scripts-v3/ads/${r.data.id}${suffix}`);
      } else {
        const r = await db.from("content_items").insert({ title: JUDUL_AWAL, platform: jenis, pic_id: me.id, content: [], source: "dashboard", publish_at: null }).select("id").single();
        if (r.error || !r.data) throw r.error ?? new Error("Naskah belum tersimpan.");
        router.push(`/preview-dashboard/scripts-v3/${r.data.id}${suffix}`);
      }
    } catch (e) {
      setError(pesanError(e, "naskah.buat"));
      lock.current = false; setBusy(false);
    }
    // Berhasil: tombol tetap terkunci sampai halaman editor terbuka (cegah naskah ganda).
  }

  return (
    <span className="inline-flex items-center gap-2" title={disabled ? hint : undefined}>
      {error ? <span role="alert" className="text-[12px] text-[var(--s3-bad)]">{error}</span> : null}
      <Button disabled={disabled || busy} onClick={() => void buat()}><Plus className="size-4" />{busy ? "Membuat…" : "Buat naskah"}</Button>
    </span>
  );
}
