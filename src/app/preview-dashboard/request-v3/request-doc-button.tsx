"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import type { MarketingRequest } from "@/lib/requests";
import type { Profile } from "@/lib/types";

const para = (text: string) => ({ id: crypto.randomUUID(), type: "paragraph", props: {}, content: text ? [{ type: "text", text, styles: {} }] : [], children: [] });

/** Isi awal dokumen request: area kosong untuk menulis, lalu brief pemohon (bila ada) di bawahnya. */
export function requestDocSeed(brief: string | null | undefined): unknown[] {
  const lines = (brief ?? "").replace(/\r/g, "").split("\n").map((l) => l.trimEnd());
  const hasBrief = lines.some((l) => l.trim());
  if (!hasBrief) return [para("")];
  return [
    para(""),
    { id: crypto.randomUUID(), type: "heading", props: { level: 3 }, content: [{ type: "text", text: "Brief dari pemohon", styles: {} }], children: [] },
    ...lines.map((l) => para(l)),
  ];
}

/**
 * Buka (atau buat sekali) dokumen tulis untuk request ini. Editor, komentar, dan QC sama dengan naskah,
 * tetapi dokumennya milik request (bukan naskah iklan).
 */
export function RequestDocButton({ request, me, theme }: { request: MarketingRequest; me?: Profile; theme: "light" | "dark" }) {
  const router = useRouter();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const suffix = `?mode=operasional${theme === "dark" ? "&tema=gelap" : ""}`;

  async function buka() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const db = createClient();
      const found = await db.from("ad_scripts").select("id").eq("request_id", request.id).maybeSingle<{ id: string }>();
      if (found.error) throw found.error;
      let id = found.data?.id;
      if (!id) {
        let team = me?.team_id ?? null;
        if (!team) {
          const t = await db.from("teams").select("id").eq("slug", "marketing").maybeSingle<{ id: string }>();
          team = t.data?.id ?? null;
        }
        if (!team) throw new Error("Tim Marketing tidak ditemukan.");
        const r = await db.from("ad_scripts").insert({ team_id: team, title: request.title.slice(0, 300) || "Dokumen request", platform: "other", content: requestDocSeed(request.brief), request_id: request.id }).select("id").single<{ id: string }>();
        if (r.error || !r.data) throw r.error ?? new Error("Dokumen belum tersimpan.");
        id = r.data.id;
      }
      router.push(`/preview-dashboard/scripts-v3/ads/${id}${suffix}`);
    } catch (e) {
      setError(pesanError(e, "request.dokumen"));
    } finally {
      lock.current = false; setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button variant="secondary" disabled={busy} onClick={() => void buka()}><FileText className="size-4" />{busy ? "Membuka…" : "Buka dokumen"}</Button>
      {error ? <p role="alert" className="m-0 text-[12px] text-[var(--s3-bad)]">{error}</p> : null}
    </div>
  );
}
