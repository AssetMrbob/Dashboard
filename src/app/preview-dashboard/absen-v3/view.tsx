"use client";

import * as React from "react";
import { Check, ChevronDown, Circle, Copy, Send } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader } from "@/components/spv3/page-header";
import Link from "next/link";
import { Pill, Section } from "@/components/spv3/kit";
import { Meter } from "@/components/spv3/meter";
import { InstagramMark, TikTokMark } from "@/components/spv3/social-icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { formatLongDate } from "@/lib/date";
import { hasProblem } from "@/lib/insight";
import type { DailyReport, Profile, Project, Todo } from "@/lib/types";

export type SosmedGrowth = {
  platform: "instagram" | "tiktok";
  followers: number | null;
  growth: number | null;
  asOf: string | null;
  source: "api" | "manual" | null;
  likes7: number;
};

const angka = (n: number) => n.toLocaleString("id-ID");
const tanda = (n: number) => (n > 0 ? "+" : "") + angka(n);
const statusTodo = (t: Todo) => (t.done ? "Selesai" : t.progress > 0 ? `Berjalan ${t.progress}%` : "Belum mulai");

/** Absen Leader: satu kolom menurun, proporsional seperti tampilan HP. */
export function AbsenView({
  me, teamSlug, teamName, teamPicker = [], today, members, todos, reports, projects, sosmed, loadError, theme,
}: {
  me: Profile; teamSlug?: string; teamName: string; teamPicker?: { slug: string; name: string; active: boolean }[]; today: string; members: Profile[]; todos: Todo[];
  reports: DailyReport[]; projects: Project[]; sosmed: SosmedGrowth[]; loadError: boolean; theme: "light" | "dark";
}) {
  const [catatan, setCatatan] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const nama = React.useMemo(() => Object.fromEntries(members.map((m) => [m.id, m.nickname.replace("Anggota ", "")])), [members]);

  const perOrang = members.map((m) => {
    const list = todos.filter((t) => t.user_id === m.id);
    return { m, list, done: list.filter((t) => t.done).length };
  });
  const totalDone = todos.filter((t) => t.done).length;
  const temuan = reports.filter((r) => hasProblem(r.problems)).map((r) => ({ who: nama[r.user_id] ?? "Anggota", text: r.problems.trim() }));
  const temuanLeader = catatan.trim();

  const teks = React.useMemo(() => {
    const baris: string[] = [`*ABSEN ${teamName.toUpperCase()}*`, formatLongDate(today), "", `*To-do tim:* ${totalDone} dari ${todos.length} selesai`];
    for (const p of perOrang) {
      baris.push(`- ${nama[p.m.id]} (${p.done}/${p.list.length})`);
      for (const t of p.list) baris.push(`   ${t.done ? "✓" : "•"} ${t.title}${t.done ? "" : ` (${statusTodo(t).toLowerCase()})`}`);
    }
    if (projects.length) {
      baris.push("", "*Project:*");
      for (const p of projects) baris.push(`- ${p.title} · ${p.progress}%${p.deadline ? ` · deadline ${formatLongDate(p.deadline)}` : ""}`);
    }
    baris.push("", "*Temuan masalah:*");
    if (!temuan.length && !temuanLeader) baris.push("- Tidak ada");
    for (const t of temuan) baris.push(`- ${t.who}: ${t.text}`);
    if (temuanLeader) baris.push(`- Leader: ${temuanLeader}`);
    if (sosmed.length) {
      baris.push("", "*Sosmed:*");
      for (const s of sosmed) {
        const label = s.platform === "instagram" ? "Instagram" : "TikTok";
        baris.push(`- ${label}: followers ${s.followers != null ? angka(s.followers) : "-"}${s.growth != null ? ` (${tanda(s.growth)})` : ""} · likes 7 hari ${angka(s.likes7)}`);
      }
    }
    return baris.join("\n");
  }, [teamName, today, totalDone, todos.length, perOrang, nama, projects, temuan, temuanLeader, sosmed]);

  const salin = async () => {
    try { await navigator.clipboard.writeText(teks); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); }
  };

  return (
    <AppShell role={me.role} teamSlug={teamSlug} activeHref="/absen" initialTheme={theme}>
      <div className="flex w-full min-w-0 flex-col gap-4 pb-8">
        <PageHeader title="Absen" date={`${formatLongDate(today)} · ${teamName}`} />
        {teamPicker.length > 1 ? (
          <nav aria-label="Pilih tim" className="flex w-full max-w-[360px] gap-1 rounded-xl bg-[var(--s3-nested)] p-1">
            {teamPicker.map((t) => (
              <Link key={t.slug} href={`/preview-dashboard/absen-v3?tim=${t.slug}`} aria-current={t.active ? "page" : undefined}
                className={`s3-focus flex h-9 flex-1 items-center justify-center rounded-lg text-[13px] font-semibold ${t.active ? "bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm" : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"}`}>{t.name}</Link>
            ))}
          </nav>
        ) : null}
        {loadError ? <p role="alert" className="s3-nested px-3 py-2 text-[13px] text-[var(--s3-bad)]">Sebagian data belum dapat dimuat. Muat ulang halaman.</p> : null}

        <div className="s3-surface grid grid-cols-2 divide-x divide-[var(--s3-border)]">
          <div className="px-4 py-3">
            <div className="text-[12px] font-semibold text-[var(--s3-muted)]">To-do tim hari ini</div>
            <div className="s3-tnum mt-1 text-[22px] font-bold">{totalDone} <span className="text-[13px] font-semibold text-[var(--s3-muted)]">dari {todos.length} selesai</span></div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[12px] font-semibold text-[var(--s3-muted)]">Temuan masalah</div>
            <div className="s3-tnum mt-1 text-[22px] font-bold">{temuan.length + (temuanLeader ? 1 : 0)}</div>
          </div>
        </div>

        <Section title="To-do tim">
          <div className="s3-surface divide-y divide-[var(--s3-border)] overflow-hidden">
            {perOrang.length ? perOrang.map(({ m, list, done }) => (
              <details key={m.id} className="group">
                <summary className="s3-focus flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                  <Avatar name={m.nickname} src={m.avatar_url} size={32} />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-[14px]">{nama[m.id]}</strong>
                    <span className="block truncate text-[12px] text-[var(--s3-muted)]">{m.job_title}</span>
                  </span>
                  <span className="w-24 shrink-0">
                    <span className="s3-tnum block text-right text-[12px] font-semibold">{done} dari {list.length}</span>
                    {list.length ? <Meter value={done} total={list.length} label={`To-do ${nama[m.id]}`} /> : null}
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-[var(--s3-muted)] transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <ul className="flex flex-col gap-1 px-4 pb-3">
                  {list.length ? list.map((t) => (
                    <li key={t.id} className="flex items-start gap-2 text-[13px]">
                      {t.done ? <Check className="mt-0.5 size-4 shrink-0 text-[var(--s3-action-text)]" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />}
                      <span className={`min-w-0 flex-1 ${t.done ? "text-[var(--s3-muted)]" : ""}`}>{t.title}</span>
                      <span className={`shrink-0 text-[12px] font-semibold ${t.done ? "text-[var(--s3-ok)]" : t.progress > 0 ? "text-[var(--s3-warn)]" : "text-[var(--s3-muted)]"}`}>{statusTodo(t)}</span>
                    </li>
                  )) : <li className="text-[13px] text-[var(--s3-muted)]">Belum ada to-do hari ini.</li>}
                </ul>
              </details>
            )) : <p className="px-4 py-3 text-[13px] text-[var(--s3-muted)]">Belum ada anggota.</p>}
          </div>
        </Section>

        <Section title={`Project (${projects.length})`}>
          <div className="s3-surface divide-y divide-[var(--s3-border)]">
            {projects.length ? projects.map((p) => (
              <div key={p.id} className="flex flex-col gap-1.5 px-4 py-3">
                <div className="flex items-baseline justify-between gap-3 text-[14px]">
                  <strong className="min-w-0 truncate">{p.title}</strong>
                  <span className="shrink-0 text-[12px] text-[var(--s3-muted)]">{nama[p.user_id] ?? ""}{p.deadline ? ` · ${formatLongDate(p.deadline)}` : ""}</span>
                </div>
                <Meter value={p.progress} total={100} label={p.title} />
              </div>
            )) : <p className="px-4 py-3 text-[13px] text-[var(--s3-muted)]">Tidak ada project berjalan.</p>}
          </div>
        </Section>

        <Section title="Temuan masalah">
          <div className="s3-surface flex flex-col gap-2 px-4 py-3">
            {temuan.length ? temuan.map((t, i) => (
              <div key={i} className="text-[13px]"><strong>{t.who}</strong><p className="m-0 whitespace-pre-wrap text-[var(--s3-muted)]">{t.text}</p></div>
            )) : <p className="m-0 text-[13px] text-[var(--s3-muted)]">Tidak ada kendala di laporan harian anggota.</p>}
            <label htmlFor="absen-catatan" className="mt-1 text-[12px] font-semibold text-[var(--s3-muted)]">Catatan Leader (opsional)</label>
            <textarea id="absen-catatan" rows={2} maxLength={1000} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-2.5 text-[13px]" />
          </div>
        </Section>

        {sosmed.length ? (
          <Section title="Pertumbuhan sosmed">
            <div className="s3-surface divide-y divide-[var(--s3-border)]">
              {sosmed.map((s) => (
                <div key={s.platform} className="flex items-center gap-3 px-4 py-3 text-[13px]">
                  {s.platform === "instagram" ? <InstagramMark className="size-5 shrink-0" /> : <TikTokMark className="size-5 shrink-0" />}
                  <span className="min-w-0 flex-1">
                    <strong className="block text-[14px]">{s.platform === "instagram" ? "Instagram" : "TikTok"}</strong>
                    <span className="block text-[12px] text-[var(--s3-muted)]">{s.asOf ? `Data ${formatLongDate(s.asOf)} · ${s.source === "api" ? "otomatis" : "manual"}` : "Belum ada data followers"}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[12px] text-[var(--s3-muted)]">Followers</span>
                    <strong className="s3-tnum block">{s.followers != null ? angka(s.followers) : "–"}{s.growth != null ? <span className={`ml-1 text-[12px] ${s.growth >= 0 ? "text-[var(--s3-ok)]" : "text-[var(--s3-bad)]"}`}>{tanda(s.growth)}</span> : null}</strong>
                  </span>
                  <span className="w-20 shrink-0 text-right">
                    <span className="block text-[12px] text-[var(--s3-muted)]">Likes 7 hari</span>
                    <strong className="s3-tnum block">{angka(s.likes7)}</strong>
                  </span>
                </div>
              ))}
            </div>
          </Section>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, "_blank", "noopener")}>
            <Send className="size-4" /> Kirim ke SPV
          </Button>
          <Button variant="secondary" onClick={salin}><Copy className="size-4" />{copied ? "Tersalin" : "Salin teks"}</Button>
        </div>
        {reports.length < members.length ? <Pill tone="warn">{members.length - reports.length} anggota belum kirim laporan harian</Pill> : null}
      </div>
    </AppShell>
  );
}
