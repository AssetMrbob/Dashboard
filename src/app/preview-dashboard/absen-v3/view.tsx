"use client";

import { PhonePeek } from "@/components/spv3/peek-form";
import * as React from "react";
import { Check, ChevronDown, Circle, Copy, Pencil, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/spv3/app-shell";
import { DateField } from "@/components/spv3/date-field";
import { ABSENCE_KINDS, ABSENCE_LABEL, absenceOn, type Absence, type AbsenceKind } from "@/lib/absences";
import { PageHeader } from "@/components/spv3/page-header";
import Link from "next/link";
import { Pill, Section } from "@/components/spv3/kit";
import { Meter } from "@/components/spv3/meter";
import { InstagramMark, TikTokMark } from "@/components/spv3/social-icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { selisihSebelumnya, type CatatanAkun, type RingkasAkun } from "@/lib/absen-sosmed";
import { formatDate, formatLongDate } from "@/lib/date";
import { hasProblem } from "@/lib/insight";
import { summarizeAbsenTodos, type AbsenScriptMeta } from "@/lib/absen-output-summary";
import { notificationV3Href } from "@/lib/notifications-v3";
import type { DailyReport, Profile, Project, Todo } from "@/lib/types";
import type { PublicationState } from "@/lib/smo-publication";

export type SosmedCard = RingkasAkun & {
  platform: "instagram" | "tiktok";
  metric: "followers" | "likes";
  target: number | null;
};

const angka = (n: number) => n.toLocaleString("id-ID");
const tanda = (n: number) => (n > 0 ? "+" : "") + angka(n);
const progressLabel = (t: Todo) => (t.done ? "100% · Selesai" : t.progress > 0 ? `Berjalan ${t.progress}%` : "0% · Belum mulai");
const statusTodo = (t: Todo) => (t.done ? "Selesai" : t.progress > 0 ? `Berjalan ${t.progress}%` : "Belum mulai");
const QC_DECISION = { acc: "ACC", revisi: "Perlu revisi", ditolak: "Ditolak" } as const;
const QC_TONE = { acc: "text-[var(--s3-ok)]", revisi: "text-[var(--s3-warn)]", ditolak: "text-[var(--s3-bad)]" } as const;

function QcDetails({ todo, role, theme }: { todo: Todo; role: Profile["role"]; theme: "light" | "dark" }) {
  if (!todo.qc_activity_type) return null;
  const items = todo.qc_activity_items ?? [];
  if (!items.length) return <span className="mt-1 block text-[12px] text-[var(--s3-muted)]">Rincian karya QC belum tersedia.</span>;
  return <ul aria-label="Rincian karya QC" className="mt-2 space-y-1.5 border-l border-[var(--s3-border)] pl-3 text-[13px]">
    {items.map((entry) => {
      const url = notificationV3Href(entry.link, role, theme);
      return <li key={entry.id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="min-w-0 flex-1 basis-[140px] break-words">{url ? <Link href={url} className="s3-focus text-[var(--s3-action-text)] hover:underline">{entry.title}</Link> : entry.title}</span>
        <span className={`shrink-0 text-[12px] font-semibold ${QC_TONE[entry.decision]}`}>{QC_DECISION[entry.decision]}</span>
      </li>;
    })}
  </ul>;
}

/** Absen Leader: satu kolom menurun, proporsional seperti tampilan HP. */
export function AbsenView({
  me, teamSlug, timSlug, teamName, teamPicker = [], today, date, periodStart, members, todos, publicationStates = {}, scriptMetadata = [], scriptMetadataError = false, reports, absences = [], projects, sosmed, sosmedRows, loadError, theme,
}: {
  me: Profile; teamSlug?: string; timSlug: string; teamName: string; teamPicker?: { slug: string; name: string; active: boolean }[]; today: string; date: string; dates: string[]; periodStart: string; absences?: Absence[];
  members: Profile[]; todos: Todo[]; publicationStates?: Record<string,PublicationState>; scriptMetadata?: AbsenScriptMeta[]; scriptMetadataError?: boolean; reports: DailyReport[]; projects: Project[]; sosmed: SosmedCard[]; sosmedRows: CatatanAkun[]; loadError: boolean; theme: "light" | "dark";
}) {
  const router = useRouter();
  const href = (q: { tim?: string; tanggal?: string }) => {
    const p = new URLSearchParams();
    if (teamPicker.length > 1 && (q.tim ?? timSlug)) p.set("tim", q.tim ?? timSlug);
    const t = q.tanggal ?? date;
    if (t !== today) p.set("tanggal", t);
    if (theme === "dark") p.set("tema", "gelap");
    const qs = p.toString();
    return `/preview-dashboard/absen-v3${qs ? `?${qs}` : ""}`;
  };
  const [catatan, setCatatan] = React.useState("");
  // HP: rincian to-do tiap anggota tertutup dulu; ditekan untuk membuka.
  const [buka, setBuka] = React.useState<Set<string>>(() => new Set());
  const toggleBuka = (id: string) => setBuka((old) => { const next = new Set(old); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const [copied, setCopied] = React.useState(false);
  const nama = React.useMemo(() => Object.fromEntries(members.map((m) => [m.id, m.nickname.replace("Anggota ", "")])), [members]);

  const perOrang = members.map((m) => {
    const list = todos.filter((t) => t.user_id === m.id);
    return { m, list, done: list.filter((t) => t.done).length, summary: summarizeAbsenTodos(list,scriptMetadata) };
  });
  const totalDone = todos.filter((t) => t.done).length;
  // Anggota yang tercatat sakit/izin/cuti tidak dihitung belum lapor.
  const belumLapor = members.filter((m) => !reports.some((r) => r.user_id === m.id) && !absenceOn(absences, m.id, date)).length;
  const temuan = reports.filter((r) => hasProblem(r.problems)).map((r) => ({ who: nama[r.user_id] ?? "Anggota", text: r.problems.trim() }));
  const temuanLeader = catatan.trim();

  const teks = React.useMemo(() => {
    const baris: string[] = [`*ABSEN ${teamName.toUpperCase()}*`, formatLongDate(date), "", `*To-do List tim:* ${totalDone} dari ${todos.length} selesai`];
    for (const p of perOrang) {
      const off = absenceOn(absences, p.m.id, date);
      baris.push("", `- ${nama[p.m.id]} (${p.done}/${p.list.length})${off ? ` · ${ABSENCE_LABEL[off.kind]}${off.note ? `: ${off.note}` : ""}` : ""}`);
      if(p.summary.items.length)baris.push(`   Ringkasan selesai: ${p.summary.items.map(x=>`${x.count} ${x.label}`).join(" · ")}`);
      if(p.summary.pending)baris.push(`   Belum selesai: ${p.summary.pending} aktivitas`);
      for (const t of p.list) {
        baris.push(`   ${t.done ? "✓" : "•"} ${t.title}${t.done ? "" : ` (${statusTodo(t).toLowerCase()})`}${t.publication_content_id ? ` · ${publicationStates[t.publication_content_id]?.label??"Status publikasi belum dimuat"}` : ""}`);
        if (t.qc_activity_type) {
          for (const entry of t.qc_activity_items ?? []) baris.push(`      - ${entry.title} · ${QC_DECISION[entry.decision]}`);
          if (!t.qc_activity_items?.length) baris.push("      - Rincian karya QC belum tersedia.");
        }
      }
    }
    if (projects.length) {
      baris.push("", "*Project:*");
      for (const p of projects) baris.push(`- ${p.title} (${p.progress}%)${p.deadline ? ` · deadline ${formatLongDate(p.deadline)}` : ""}`);
    }
    baris.push("", "*Temuan masalah:*");
    if (!temuan.length && !temuanLeader) baris.push("- Tidak ada");
    for (const t of temuan) baris.push(`- ${t.who}: ${t.text}`);
    if (temuanLeader) baris.push(`- Leader: ${temuanLeader}`);
    if (sosmed.length) {
      baris.push("", "*Sosmed:*");
      for (const s of sosmed) {
        const label = s.platform === "instagram" ? "Instagram followers" : "TikTok likes";
        baris.push(`- ${label}: ${tanda(s.periode)} periode ini${s.target ? ` dari target ${angka(s.target)}` : ""}`);
      }
    }
    return baris.join("\n");
  }, [teamName, date, totalDone, todos.length, perOrang, nama, projects, temuan, temuanLeader, sosmed, absences, publicationStates]);

  const salin = async () => {
    try { await navigator.clipboard.writeText(teks); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); }
  };

  return (
    <AppShell role={me.role} teamSlug={teamSlug} activeHref="/absen" initialTheme={theme}>
      <div className="flex w-full min-w-0 flex-col gap-4 pb-8">
        <PageHeader title="Absen" date={`${formatLongDate(date)} · ${teamName}`} />
        {teamPicker.length > 1 ? (
          <nav aria-label="Pilih tim" className="flex w-full max-w-[360px] gap-1 rounded-xl bg-[var(--s3-nested)] p-1">
            {teamPicker.map((t) => (
              <Link key={t.slug} href={href({ tim: t.slug })} aria-current={t.active ? "page" : undefined}
                className={`s3-focus flex h-9 flex-1 items-center justify-center rounded-lg text-[13px] font-semibold ${t.active ? "bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm" : "text-[var(--s3-muted)] hover:text-[var(--s3-text)]"}`}>{t.name}</Link>
            ))}
          </nav>
        ) : null}
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-[220px] flex-col gap-1">
            <span className="text-[12px] font-semibold text-[var(--s3-muted)]">Tanggal report</span>
            <DateField value={date} ariaLabel="Tanggal report" clearable={false} max={today}
              onChange={(v) => { if (v && v !== date) router.push(href({ tanggal: v })); }} />
          </label>
          {date !== today ? (
            <Link href={href({ tanggal: today })} className="s3-focus inline-flex h-9 items-center rounded-xl border border-[var(--s3-border)] px-3 text-[13px] font-semibold text-[var(--s3-muted)] hover:text-[var(--s3-text)]">Hari ini</Link>
          ) : null}
        </div>
        {loadError ? <p role="alert" className="s3-nested px-3 py-2 text-[13px] text-[var(--s3-bad)]">Sebagian data belum dapat dimuat. Muat ulang halaman.</p> : null}

        <div className="s3-surface grid grid-cols-2 divide-x divide-[var(--s3-border)]">
          <div className="px-4 py-3">
            <div className="text-[12px] font-semibold text-[var(--s3-muted)]">To-do tim{date === today ? " hari ini" : ""}</div>
            <div className="s3-tnum mt-1 text-[22px] font-bold">{totalDone} <span className="text-[13px] font-semibold text-[var(--s3-muted)]">dari {todos.length} selesai</span></div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[12px] font-semibold text-[var(--s3-muted)]">Temuan masalah</div>
            <div className="s3-tnum mt-1 text-[22px] font-bold">{temuan.length + (temuanLeader ? 1 : 0)}</div>
          </div>
        </div>

        <Section title="To-do tim">
          {scriptMetadataError&&<p role="status" className="mb-2 text-[12px] text-[var(--s3-muted)]">Sebagian format naskah belum dapat dimuat. Ringkasan menggunakan jenis aktivitas yang tercatat.</p>}
          <div className="flex flex-col gap-3">
            {perOrang.length ? perOrang.map(({ m, list, done, summary }) => (
              <section key={m.id} aria-label={`To-do ${nama[m.id]}`} className="s3-surface overflow-hidden">
                <header className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Avatar name={m.nickname} src={m.avatar_url} size={36} />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-[15px]">{nama[m.id]}</strong>
                    <span className="block truncate text-[13px] text-[var(--s3-muted)]">{m.job_title}</span>
                  </span>
                  {/* HP: tombol turun ke baris kedua supaya nama tidak terhimpit. */}
                  <div className="order-last flex w-full justify-end sm:order-none sm:w-auto">
                    <AbsenceControl userId={m.id} name={nama[m.id]} date={date} absence={absenceOn(absences, m.id, date)} />
                  </div>
                  <span className="w-28 shrink-0">
                    <span className="s3-tnum block text-right text-[13px] font-semibold">{done} dari {list.length}</span>
                    {list.length ? <Meter value={done} total={list.length} label={`To-do ${nama[m.id]}`} /> : null}
                  </span>
                  {list.length > 0 && <button type="button" aria-expanded={buka.has(m.id)} onClick={() => toggleBuka(m.id)} className="s3-focus order-last -mt-1 inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-[12px] font-semibold text-[var(--s3-action-text)] md:hidden">{buka.has(m.id) ? "Tutup rincian" : "Lihat rincian"}<ChevronDown className={`size-4 transition-transform ${buka.has(m.id) ? "rotate-180" : ""}`} aria-hidden /></button>}
                </header>
                <div className={buka.has(m.id) ? "" : "max-md:hidden"}>
                {list.length>0&&<div aria-label={`Ringkasan aktivitas ${nama[m.id]}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5 px-4 pb-3 text-[12px] sm:pl-[64px]">
                  <span className="text-[var(--s3-muted)]">Selesai:</span>
                  {summary.items.length?summary.items.map(item=><span key={item.label} className="inline-flex max-w-full items-baseline gap-1 rounded-md border border-[var(--s3-border)] bg-[var(--s3-nested)] px-2 py-1 text-[var(--s3-text)]"><strong className="s3-tnum text-[var(--s3-action-text)]">{item.count}</strong> {item.label}</span>):<span className="text-[var(--s3-muted)]">Belum ada aktivitas selesai</span>}
                  {summary.pending>0&&<span className="text-[var(--s3-warn)]">{summary.pending} belum selesai</span>}
                </div>}
                {list.length ? (
                  <table className="w-full table-fixed border-t border-[var(--s3-border)] text-left text-[14px]">
                    <thead className="bg-[var(--s3-nested)] text-[13px] text-[var(--s3-muted)]">
                      <tr>
                        <th scope="col" className="px-4 py-2.5 font-semibold">Aktivitas</th>
                        <th scope="col" className="hidden w-[28%] border-l border-[var(--s3-border)] px-4 py-2.5 font-semibold sm:table-cell">Kategori</th>
                        <th scope="col" className="w-[34%] border-l border-[var(--s3-border)] px-4 py-2.5 font-semibold sm:w-[22%]">Progress</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--s3-border)]">
                      {list.map((t) => (
                        <tr key={t.id}>
                          <td className="px-4 py-3 align-top">
                            <div className="flex items-start gap-2">
                              {t.done ? <Check className="mt-0.5 size-4 shrink-0 text-[var(--s3-ok)]" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-[var(--s3-muted)]" aria-hidden />}
                              <div className="min-w-0 flex-1 break-words"><span>{t.title}</span><span className="mt-0.5 block text-[12px] text-[var(--s3-muted)] sm:hidden">{t.category || t.output_type || (t.qc_activity_type ? "QC otomatis" : "")}</span><QcDetails todo={t} role={me.role} theme={theme} /></div>
                            </div>
                          </td>
                          <td className="hidden border-l border-[var(--s3-border)] px-4 py-3 align-top text-[var(--s3-muted)] sm:table-cell">{t.category || t.output_type || (t.qc_activity_type ? "QC otomatis" : "–")}</td>
                          <td className={`border-l border-[var(--s3-border)] px-4 py-3 align-top font-semibold ${t.done ? "text-[var(--s3-ok)]" : t.progress > 0 ? "text-[var(--s3-warn)]" : "text-[var(--s3-muted)]"}`}>{progressLabel(t)}{t.publication_content_id&&<span className="mt-1 block text-xs font-normal text-[var(--s3-action-text)]">{publicationStates[t.publication_content_id]?.label??"Status publikasi belum dimuat"}</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className="m-0 border-t border-[var(--s3-border)] px-4 py-3 text-[14px] text-[var(--s3-muted)]">Belum ada to-do{date === today ? " hari ini" : ""}.</p>}
                </div>
              </section>
            )) : <p className="s3-surface m-0 px-4 py-3 text-[14px] text-[var(--s3-muted)]">Belum ada anggota.</p>}
          </div>
        </Section>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Section title={`Project (${projects.length})`}>
            <div className="flex flex-col gap-2">
              {projects.length ? projects.map((p) => (
                <div key={p.id} className="s3-surface flex flex-col gap-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-3 text-[14px]">
                    <strong className="min-w-0 break-words">{p.title}</strong>
                    <span className="s3-tnum shrink-0 text-[13px] font-semibold">{p.progress}%</span>
                  </div>
                  <span className="text-[12px] text-[var(--s3-muted)]">{nama[p.user_id] ?? "–"}{p.deadline ? ` · deadline ${formatLongDate(p.deadline)}` : " · tanpa deadline"}</span>
                  <Meter value={p.progress} total={100} label={p.title} />
                </div>
              )) : <p className="s3-surface m-0 px-4 py-3 text-[13px] text-[var(--s3-muted)]">Tidak ada project berjalan.</p>}
            </div>
          </Section>

          <Section title={`Temuan masalah (${temuan.length})`}>
            <div className="flex flex-col gap-2">
              {temuan.length ? temuan.map((t, i) => (
                <div key={i} className="s3-surface border-l-4 border-l-[var(--s3-warn)] px-4 py-3 text-[13px]">
                  <span className="flex items-center gap-2"><span className="s3-tnum grid size-5 shrink-0 place-items-center rounded-full bg-[var(--s3-warn-soft)] text-[11px] font-bold text-[var(--s3-warn)]">{i + 1}</span><strong>{t.who}</strong></span>
                  <p className="m-0 mt-1.5 whitespace-pre-wrap text-[var(--s3-muted)]">{t.text}</p>
                </div>
              )) : <p className="s3-surface m-0 px-4 py-3 text-[13px] text-[var(--s3-muted)]">Tidak ada kendala di laporan harian anggota.</p>}
              <div className="s3-surface flex flex-col gap-1.5 px-4 py-3">
                <label htmlFor="absen-catatan" className="text-[12px] font-semibold text-[var(--s3-muted)]">Catatan Leader (opsional)</label>
                <textarea id="absen-catatan" rows={2} maxLength={1000} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="s3-focus w-full rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-2.5 text-[13px]" />
              </div>
            </div>
          </Section>
        </div>

        {sosmed.length ? (
          <Section title="Pertumbuhan sosmed">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {sosmed.map((s) => <SosmedTile key={s.platform} s={s} date={date} today={today} periodStart={periodStart} rows={sosmedRows} />)}
            </div>
          </Section>
        ) : null}

        <Section title="Pratinjau pesan">
          <pre aria-label="Pratinjau pesan laporan" className="s3-surface m-0 max-h-[420px] overflow-auto whitespace-pre-wrap break-words px-4 py-3 font-sans text-[13px] leading-relaxed">{tampilWa(teks)}</pre>
          <p className="m-0 mt-2 text-[12px] text-[var(--s3-muted)]">Tampilan seperti di WhatsApp. Tombol Kirim membuka WhatsApp dengan pesan ini; pilih grup tujuan di sana.</p>
        </Section>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(teks)}`, "_blank", "noopener")}>
            <Send className="size-4" /> Kirim ke grup WhatsApp
          </Button>
          <Button variant="secondary" onClick={salin}><Copy className="size-4" />{copied ? "Tersalin" : "Salin teks"}</Button>
        </div>
        {belumLapor > 0 ? <Pill tone="warn">{belumLapor} anggota belum kirim laporan harian</Pill> : null}
      </div>
    </AppShell>
  );
}

/** Pratinjau format WhatsApp: *teks* ditampilkan tebal (tanda bintang tidak ikut tampil), sama seperti di WhatsApp. */
function tampilWa(teks: string): React.ReactNode[] {
  return teks.split(/(\*[^*\n]+\*)/g).map((bagian, i) =>
    /^\*[^*\n]+\*$/.test(bagian) ? <strong key={i}>{bagian.slice(1, -1)}</strong> : bagian);
}

/** Tandai anggota tidak masuk (Sakit/Izin/Cuti) untuk tanggal ini; hanya Leader tim / SPV (dijaga RLS). */
function AbsenceControl({ userId, name, date, absence }: { userId: string; name: string; date: string; absence: Absence | null }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [kind, setKind] = React.useState<AbsenceKind>("izin");
  const [until, setUntil] = React.useState(date);
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const supabase = React.useMemo(() => createClient(), []);

  const simpan = async () => {
    setBusy(true); setErr("");
    const { error } = await supabase.from("member_absences").insert({ user_id: userId, date_from: date, date_to: until < date ? date : until, kind, note: note.trim() });
    setBusy(false);
    if (error) { setErr(pesanError(error, "absen.tandai")); return; }
    setOpen(false); setNote(""); router.refresh();
  };
  const hapus = async () => {
    if (!absence) return;
    setBusy(true); setErr("");
    const { error } = await supabase.from("member_absences").delete().eq("id", absence.id);
    setBusy(false);
    if (error) { setErr(pesanError(error, "absen.hapus")); return; }
    router.refresh();
  };

  if (absence) {
    return (
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="flex items-center gap-1.5">
          <Pill tone="neutral">{ABSENCE_LABEL[absence.kind]}{absence.date_to > absence.date_from ? ` s/d ${formatDate(absence.date_to)}` : ""}</Pill>
          <button type="button" disabled={busy} onClick={hapus} className="s3-focus cursor-pointer rounded-md px-1.5 py-0.5 text-[12px] text-[var(--s3-muted)] hover:text-[var(--s3-bad)]" aria-label={`Hapus tanda ${ABSENCE_LABEL[absence.kind]} ${name}`}>Hapus</button>
        </span>
        {absence.note ? <span className="max-w-[220px] truncate text-[11px] text-[var(--s3-muted)]" title={absence.note}>{absence.note}</span> : null}
        {err ? <span role="alert" className="text-[11px] text-[var(--s3-bad)]">{err}</span> : null}
      </span>
    );
  }
  if (!open) {
    return <button type="button" onClick={() => { setOpen(true); setUntil(date); }} className="s3-focus shrink-0 cursor-pointer rounded-lg border border-[var(--s3-border)] px-2.5 py-1 text-[12px] font-semibold text-[var(--s3-muted)] hover:text-[var(--s3-text)]">Tandai tidak masuk</button>;
  }
  return (
    <div className="flex w-full max-w-[340px] shrink-0 flex-col gap-2 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-nested)] p-2.5" role="group" aria-label={`Tandai ${name} tidak masuk`}>
      <div className="flex gap-1">
        {ABSENCE_KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
            className={`s3-focus h-8 flex-1 cursor-pointer rounded-lg text-[12px] font-semibold ${kind === k ? "bg-[var(--s3-card)] text-[var(--s3-text)] shadow-sm" : "text-[var(--s3-muted)]"}`}>{ABSENCE_LABEL[k]}</button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-[12px] text-[var(--s3-muted)]">Sampai
        <DateField value={until} onChange={(v) => setUntil(v || date)} ariaLabel="Sampai tanggal" clearable={false} min={date} />
      </label>
      <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Keterangan (opsional)" className="h-8 text-[12px]" />
      {err ? <span role="alert" className="text-[11px] text-[var(--s3-bad)]">{err}</span> : null}
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" disabled={busy} onClick={simpan}>Simpan</Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => { setOpen(false); setErr(""); }}>Batal</Button>
      </div>
    </div>
  );
}

/** Kartu IG / TikTok: pertumbuhan periode dibanding target, plus isi total manual. */
function SosmedTile({ s, date, today, periodStart, rows }: { s: SosmedCard; date: string; today: string; periodStart: string; rows: CatatanAkun[] }) {
  const router = useRouter();
  const [edit, setEdit] = React.useState(false);
  const [val, setVal] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState("");
  const ig = s.platform === "instagram";
  const satuan = ig ? "followers" : "likes";
  const pct = s.target ? Math.round((Math.max(s.periode, 0) / s.target) * 100) : null;
  const sumber = s.sumber === "api" ? "otomatis" : s.sumber === "video" ? "dari likes video" : s.sumber === "manual" ? "manual" : null;

  async function simpan() {
    const total = Number(val.replace(/[.,\s]/g, ""));
    if (!/^\d[\d.,\s]*$/.test(val.trim()) || !Number.isFinite(total) || total <= 0) return setMsg(`Isi total ${satuan} dengan angka.`);
    setBusy(true); setMsg("");
    const db = createClient();
    const pada = rows.find((r) => r.platform === s.platform && r.recorded_date === date);
    let error;
    if (ig) {
      const net = selisihSebelumnya(rows, "instagram", date, total, "followers_count");
      ({ error } = await db.from("follower_metrics").upsert(
        { platform: "instagram", recorded_date: date, followers_count: total, net_growth: net, sumber: "manual", catatan: "Dicatat manual di Absen" },
        { onConflict: "platform,recorded_date" }));
    } else if (pada) {
      ({ error } = await db.from("follower_metrics").update({ likes_count: total }).eq("platform", "tiktok").eq("recorded_date", date));
    } else {
      const lastFollowers = rows.filter((r) => r.platform === "tiktok" && r.recorded_date < date).sort((a, b) => (a.recorded_date < b.recorded_date ? 1 : -1))[0]?.followers_count ?? 0;
      ({ error } = await db.from("follower_metrics").insert(
        { platform: "tiktok", recorded_date: date, followers_count: lastFollowers, net_growth: 0, likes_count: total, sumber: "manual", catatan: "Likes dicatat manual di Absen" }));
    }
    setBusy(false);
    if (error) return setMsg(`Gagal menyimpan. ${pesanError(error)}`);
    setEdit(false); setVal(""); router.refresh();
  }

  return (
    <div className="s3-surface flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center gap-3">
        {ig ? <InstagramMark className="size-6 shrink-0" /> : <TikTokMark className="size-6 shrink-0" />}
        <span className="min-w-0 flex-1">
          <strong className="block text-[15px]">{ig ? "Instagram" : "TikTok"}</strong>
          <span className="block text-[13px] text-[var(--s3-muted)]">{ig ? "Pertumbuhan followers" : "Penambahan likes"} periode ini</span>
        </span>
        {pct != null ? <Pill tone={pct >= 100 ? "ok" : "brand"}>{pct}%</Pill> : null}
      </div>
      <div className="s3-tnum flex items-baseline gap-1.5">
        <span className={`text-[28px] font-bold leading-none ${s.periode < 0 ? "text-[var(--s3-bad)]" : ""}`}>{tanda(s.periode)}</span>
        <span className="text-[14px] font-semibold text-[var(--s3-muted)]">{s.target ? `dari target ${angka(s.target)}` : "target belum diatur"}</span>
      </div>
      {s.target ? <Meter value={Math.max(s.periode, 0)} total={s.target} label={`${ig ? "Followers Instagram" : "Likes TikTok"} periode ini`} /> : null}
      <dl className="grid grid-cols-2 gap-2 text-[13px]">
        <div className="rounded-xl bg-[var(--s3-nested)] px-3 py-2">
          <dt className="text-[var(--s3-muted)]">{date === today ? "Hari ini" : formatDate(date)}</dt>
          <dd className={`s3-tnum m-0 text-[16px] font-bold ${s.hariIni == null ? "text-[var(--s3-muted)]" : s.hariIni >= 0 ? "text-[var(--s3-ok)]" : "text-[var(--s3-bad)]"}`}>{s.hariIni == null ? "–" : tanda(s.hariIni)}</dd>
        </div>
        <div className="rounded-xl bg-[var(--s3-nested)] px-3 py-2">
          <dt className="text-[var(--s3-muted)]">Total {satuan}</dt>
          <dd className="s3-tnum m-0 text-[16px] font-bold">{s.total != null ? angka(s.total) : "–"}</dd>
        </div>
      </dl>
      <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--s3-muted)]">
        <span>{s.asOf ? `Data ${formatDate(s.asOf)}${sumber ? ` · ${sumber}` : ""}` : sumber ? `Sejak ${formatDate(periodStart)} · ${sumber}` : `Belum ada data ${satuan}`}</span>
        {!edit ? <Button size="sm" variant="ghost" onClick={() => { setEdit(true); setMsg(""); }}><Pencil className="size-3.5" />Isi manual</Button> : null}
      </div>
      <PhonePeek open={edit} onClose={() => setEdit(false)} title={`Isi total ${satuan}`}>
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void simpan(); }}>
          <label className="text-[12px] font-semibold text-[var(--s3-muted)]" htmlFor={`total-${s.platform}`}>Total {satuan} sekarang ({formatDate(date)})</label>
          <div className="flex gap-2">
            <Input id={`total-${s.platform}`} inputMode="numeric" autoFocus value={val} onChange={(e) => setVal(e.target.value)} placeholder={ig ? "Contoh: 165200" : "Contoh: 4500000"} />
            <Button size="sm" className="h-11" disabled={busy} type="submit">{busy ? "Menyimpan…" : "Simpan"}</Button>
            <Button size="sm" variant="secondary" className="h-11" type="button" onClick={() => setEdit(false)}>Batal</Button>
          </div>
          <p className="m-0 text-[12px] text-[var(--s3-muted)]">Pertumbuhan dihitung dari total ini dikurangi catatan terakhir sebelumnya.</p>
          {msg ? <p role="alert" className="m-0 text-[12px] text-[var(--s3-bad)] md:hidden">{msg}</p> : null}
        </form>
      </PhonePeek>
      {msg ? <p role="alert" className={`m-0 text-[12px] text-[var(--s3-bad)]${edit ? " max-md:hidden" : ""}`}>{msg}</p> : null}
    </div>
  );
}
