"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ExternalLink, Megaphone } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { InstagramMark, TikTokMark } from "./social-icons";
import type { RingkasIklan, RingkasSosmed } from "@/lib/ringkasan-performa";
import { TARGET_CTR_IKLAN } from "@/lib/integrasi/ads-api";

const angka = (n: number | null | undefined, d = 0) => (n === null || n === undefined ? "–" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n));
const ringkas = (n: number | null | undefined) => (n === null || n === undefined ? "–" : new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n));
const muted = "text-[var(--s3-muted)]";

function Stat({ label, value, note, tone }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="s3-nested min-w-0 px-3 py-2.5">
      <p className={cn("text-[12px]", muted)}>{label}</p>
      <p className="s3-tnum mt-0.5 text-[18px] font-bold leading-tight">{value}</p>
      {note ? <p className={cn("mt-0.5 text-[11.5px]", tone === "good" ? "text-[var(--s3-action-text)]" : tone === "bad" ? "text-[var(--s3-bad)]" : muted)}>{note}</p> : null}
    </div>
  );
}

function Delta({ v }: { v: number | null }) {
  if (v === null) return <span>belum ada pembanding</span>;
  if (v === 0) return <span>sama dengan minggu lalu</span>;
  return <span className="inline-flex items-center gap-0.5">{v > 0 ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}{v > 0 ? "+" : ""}{angka(v)} dalam 7 hari</span>;
}

function SosmedColumn({ s }: { s: RingkasSosmed }) {
  const Icon = s.platform === "instagram" ? InstagramMark : TikTokMark;
  const nama = s.platform === "instagram" ? "Instagram" : "TikTok";
  const tayangan = s.views7 ?? (s.posts7 ? s.postViews7 : null);
  return (
    <section aria-label={nama} className="min-w-0 space-y-2">
      <h3 className="flex items-center gap-2 text-[14px] font-bold"><Icon className="size-4" aria-hidden />{nama}</h3>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Followers" value={ringkas(s.followers)} note={<Delta v={s.followersDelta} />} tone={s.followersDelta === null ? undefined : s.followersDelta >= 0 ? "good" : "bad"} />
        <Stat label="Ditonton 7 hari" value={ringkas(tayangan)} note={s.views7 === null && s.posts7 ? "dari postingan baru" : undefined} />
        <Stat label="Postingan 7 hari" value={angka(s.posts7)} />
        <Stat label="Interaksi rata-rata" value={s.avgEr === null ? "–" : `${angka(s.avgEr, 2)}%`} note="dari penonton" />
      </div>
      {s.best ? (
        <a href={s.best.url} target="_blank" rel="noopener noreferrer" className="s3-focus flex items-center gap-2 rounded-[12px] border border-[var(--s3-border)] px-3 py-2 text-[12.5px] hover:bg-[var(--s3-soft)]">
          <span className="min-w-0 flex-1"><span className={cn("block text-[11px]", muted)}>Paling banyak ditonton minggu ini</span><span className="block truncate font-semibold">{s.best.caption || "Buka postingan"}</span></span>
          <span className="s3-tnum shrink-0 font-bold">{ringkas(s.best.views)}</span><ExternalLink className="size-3.5 shrink-0" aria-hidden />
        </a>
      ) : <p className={cn("text-[12px]", muted)}>{s.posts7 ? "Angka tayangan postingan baru belum masuk." : "Belum ada postingan baru dalam 7 hari."}</p>}
      {s.lastDate ? <p className={cn("text-[11px]", muted)}>Data akun sampai {new Date(`${s.lastDate}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</p> : null}
    </section>
  );
}

/** Ringkasan cepat IG + TikTok (7 hari) untuk dashboard SPV/Leader. */
export function QuickSosmed({ data }: { data: RingkasSosmed[] | null }) {
  return (
    <Card className="min-w-0">
      <CardHeader className="flex-wrap">
        <CardTitle>Sosmed minggu ini</CardTitle>
        <Button variant="link" size="sm" asChild><Link href="/performa-clean">Lihat detail</Link></Button>
      </CardHeader>
      <div className="p-5 pt-3">
        {data ? <div className="grid gap-5 md:grid-cols-2">{data.map((s) => <SosmedColumn key={s.platform} s={s} />)}</div>
          : <p className={cn("text-[13px]", muted)}>Data sosmed belum bisa dimuat. Coba muat ulang halaman.</p>}
      </div>
    </Card>
  );
}

/** Ringkasan cepat iklan Marketing (Google + TikTok Ads, 7 hari). */
export function QuickIklan({ data }: { data: RingkasIklan }) {
  return (
    <Card className="min-w-0">
      <CardHeader className="flex-wrap">
        <CardTitle className="flex items-center gap-2"><Megaphone className="size-4" aria-hidden />Iklan minggu ini</CardTitle>
        <Button variant="link" size="sm" asChild><Link href="/preview-dashboard/creative-v3">Lihat detail</Link></Button>
      </CardHeader>
      <div className="p-5 pt-3">
        {data.ok ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              <Stat label="Biaya iklan" value={`Rp${ringkas(data.spend)}`} />
              <Stat label="Dilihat" value={ringkas(data.impressions)} />
              <Stat label="Diklik" value={ringkas(data.clicks)} />
              <Stat label="Rasio klik (CTR)" value={data.ctr === null ? "–" : `${angka(data.ctr, 2)}%`}
                note={data.ctr === null ? undefined : data.ctr > TARGET_CTR_IKLAN ? `di atas target ${TARGET_CTR_IKLAN}%` : `di bawah target ${TARGET_CTR_IKLAN}%`}
                tone={data.ctr === null ? undefined : data.ctr > TARGET_CTR_IKLAN ? "good" : "bad"} />
            </div>
            <p className="text-[13px]"><strong className="s3-tnum">{data.lolosCtr}</strong> dari <strong className="s3-tnum">{data.ads}</strong> iklan lolos target CTR.</p>
            {data.best ? <p className="text-[13px]">Iklan terbaik: <strong>{data.best.name}</strong> <span className={muted}>({data.best.platform === "google" ? "Google" : "TikTok"} · CTR {angka(data.best.ctr, 2)}% · Rp{ringkas(data.best.spend)})</span></p> : null}
            <p className={cn("text-[11px]", muted)}>{data.sumber.join(" + ")} · {new Date(`${data.start}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" })} – {new Date(`${data.end}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}</p>
          </div>
        ) : <p className={cn("text-[13px]", muted)}>{data.alasan}</p>}
      </div>
    </Card>
  );
}
