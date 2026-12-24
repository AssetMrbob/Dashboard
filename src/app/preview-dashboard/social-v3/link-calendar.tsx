"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Link2, Search } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { formatDate } from "@/lib/date";
import { CONTENT_LABEL, FORMAT_LABEL, type ContentItem } from "@/lib/content";
import { kandidatKalender, publicationKey } from "@/lib/social-posts";

export type PostTanpaKalender = { rowId: string; postId: string; title: string; url: string | null; publishAt: string | null };

/**
 * Menghubungkan postingan Metricool ke konten Kalender dengan mengisi link postingan.
 * Trigger database `content_items_link_social` yang menyambungkan datanya.
 */
export function HubungkanKalenderDialog({
  post,
  items,
  platform,
  memberName,
  onClose,
  onLinked,
}: {
  post: PostTanpaKalender | null;
  items: ContentItem[];
  platform: "instagram" | "tiktok";
  memberName: (id: string | null) => string | null;
  onClose: () => void;
  onLinked: () => void;
}) {
  const [cari, setCari] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const kandidat = useMemo(() => {
    if (!post) return [];
    const q = cari.trim().toLowerCase();
    return kandidatKalender(items, platform, post.publishAt)
      .filter((i) => !q || i.title.toLowerCase().includes(q) || (memberName(i.pic_id) ?? "").toLowerCase().includes(q))
      .slice(0, 40);
  }, [post, items, platform, cari, memberName]);

  function tutup() {
    setCari(""); setMsg(""); setBusy(null);
    onClose();
  }

  async function pilih(item: ContentItem) {
    if (!post?.url || busy) return;
    setBusy(item.id); setMsg("");
    const sb = createClient();
    const { error } = await sb.from("content_items").update({ post_url: post.url }).eq("id", item.id);
    if (error) { setBusy(null); return setMsg(`Gagal menghubungkan. ${pesanError(error)}`); }
    const { data } = await sb.from("social_posts").select("content_item_id").eq("id", post.postId).maybeSingle<{ content_item_id: string | null }>();
    setBusy(null);
    if (data && data.content_item_id !== item.id) {
      return setMsg("Link sudah tersimpan di Kalender, tetapi postingan ini masih tersambung ke konten Kalender lain. Cek konten lama itu di Kalender Konten, lalu hapus atau perbaiki link-nya.");
    }
    setCari("");
    onLinked();
  }

  const open = Boolean(post);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) tutup(); }}>
      <DialogContent open={open} size="lg" title="Hubungkan ke Kalender" description={post ? `${post.title}${post.publishAt ? ` · tayang ${formatDate(post.publishAt)}` : ""}` : undefined}>
        {post && (
          <div className="space-y-3 text-[13px]">
            <p className="text-[12px] text-[var(--s3-muted)]">
              Pilih konten Kalender yang sesuai dengan postingan ini. Link postingan akan diisi otomatis, lalu konten masuk perhitungan KPI.
              Yang tampil hanya konten {platform === "instagram" ? "Instagram" : "TikTok"} yang belum punya link, diurutkan dari tanggal publish terdekat.
            </p>
            {!post.url || !publicationKey(post.url) ? (
              <p className="rounded-lg bg-[var(--s3-warn-soft)] p-3 text-[12px] text-[var(--s3-warn)]">Link postingan dari Metricool belum tersedia, jadi belum bisa dihubungkan. Coba lagi setelah sinkronisasi berikutnya.</p>
            ) : (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--s3-muted)]" aria-hidden />
                  <Input type="search" autoFocus aria-label="Cari konten kalender" placeholder="Cari judul atau PIC di kalender..." value={cari} onChange={(e) => setCari(e.target.value)} className="pl-9" />
                </div>
                {msg && <p role="alert" className="rounded-lg bg-[var(--s3-warn-soft)] p-3 text-[12px] text-[var(--s3-warn)]">{msg}</p>}
                <ul className="max-h-[50dvh] divide-y divide-[var(--s3-border)] overflow-y-auto rounded-lg border border-[var(--s3-border)]">
                  {kandidat.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 break-words font-medium leading-snug">{i.title}</p>
                        <p className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-[var(--s3-muted)]">
                          <span>{i.publish_at ? formatDate(i.publish_at) : "Tanpa tanggal"}</span>
                          {i.format && <span>{FORMAT_LABEL[i.format]}</span>}
                          {i.content_status && <span>{CONTENT_LABEL[i.content_status]}</span>}
                          <span>PIC: {memberName(i.pic_id) ?? "—"}</span>
                        </p>
                      </div>
                      <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void pilih(i)}>
                        <Link2 className="size-3.5" aria-hidden />{busy === i.id ? "Menyimpan…" : "Pilih"}
                      </Button>
                    </li>
                  ))}
                  {!kandidat.length && <li className="px-3 py-6 text-center text-[12px] text-[var(--s3-muted)]">{cari ? "Tidak ada konten kalender yang cocok." : "Semua konten kalender sudah punya link."}</li>}
                </ul>
                <p className="flex items-center gap-1.5 text-[12px] text-[var(--s3-muted)]">
                  <CalendarPlus className="size-3.5" aria-hidden />Kontennya belum ada di Kalender?
                  <Link href="/kalender" className="font-medium text-[var(--s3-action-text)] hover:underline">Buat dulu di Kalender Konten</Link>
                </p>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
