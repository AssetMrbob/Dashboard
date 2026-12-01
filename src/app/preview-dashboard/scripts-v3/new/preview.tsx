"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ContentItem, Platform } from "@/lib/content";
import type { Profile } from "@/lib/types";
import { AppShell } from "@/components/spv3/app-shell";
import { ScriptDocumentPreview } from "../[id]/preview";

export function LocalScriptPreview({ me, teamSlug, draftId, theme, fixture = false }: { me: Profile; teamSlug?: string; draftId: string; theme: "light" | "dark"; fixture?: boolean }) {
  const [item, setItem] = useState<ContentItem | null>(null);
  useEffect(() => {
    if (!draftId) return;
    try {
      const raw = localStorage.getItem(`phase09e:${me.id}:local:${draftId}:seed`);
      if (!raw) return;
      const seed = JSON.parse(raw) as { title: string; platform: Platform; blocks: unknown[]; template: string };
      if (!Array.isArray(seed.blocks) || typeof seed.title !== "string") return;
      setItem({ id: `local:${draftId}`, team_id: me.team_id ?? "", created_by: me.id, title: seed.title,
        platform: seed.platform, format: null, pic_id: me.id, pillar: null, script_status: "draft", production_status: null,
        thumbnail_status: null, content_status: null, revision_count: 0, is_idea: false, publish_at: null, post_url: null,
        talent: "", reference: "", assets: "", thumbnail_url: null, template: seed.template, content: seed.blocks,
        source: "preview-local", created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    } catch { /* invalid local draft */ }
  }, [draftId, me.id, me.team_id]);
  if (item) return <ScriptDocumentPreview me={me} teamSlug={teamSlug} item={item} theme={theme} fixture={fixture} />;
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/naskah" initialTheme={theme}><div className="s3-surface p-6"><h1 className="text-lg font-bold">Draft lokal tidak ditemukan</h1><p className="mt-2 text-[13px] text-[var(--s3-muted)]">Draft ini hanya tersedia di browser tempat dibuat.</p><Link href={`/preview-dashboard/scripts-v3${fixture ? `?mode=fixture${theme === "dark" ? "&tema=gelap" : ""}` : theme === "dark" ? "?tema=gelap" : ""}`} className="mt-3 inline-block text-[var(--s3-action-text)]">Kembali ke Scripts</Link></div></AppShell>;
}
