"use client";

import * as React from "react";
import { Check, Circle } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { MEMBERS, REPORTS, TEAMS, TODAY } from "../fixtures";
import { ACTIVITY, dayLabel, hhmm, minutesLate, trend } from "../stats";
import { EmptyState } from "../states";
import { DateFilter, MemberPicker, OptionSelect } from "../filters";
import { Section, StatGrid, Pill, TwoCol, Stack, FixtureNote } from "../kit";
import { useDetail } from "../detail-context";
import { DayReportsTable } from "./overview-details";

import { useSpvData } from "../data-context";

/* ---------- Laporan satu anggota di satu tanggal (isi laporan yang tersimpan) ---------- */
export function ReportDetail({ userId, date }: { userId: string; date: string }) {
  const spv = useSpvData();
  const m = spv?.members.find((x) => x.id === userId) ?? MEMBERS.find((x) => x.id === userId);
  const team = spv?.teams.find((t) => t.id === m?.team_id)?.name ?? TEAMS.find((t) => t.id === m?.team_id)?.name;
  const r = (spv?.rawReports ?? REPORTS).find((x) => x.user_id === userId && x.date === date);
  const todayStr = spv?.today ?? TODAY;
  if (!m) return null;
  const head = (
    <div className="flex flex-wrap items-center gap-3">
      <Avatar name={m.nickname} src={m.avatar_url} size={44} />
      <div className="flex-1">
        <div className="text-[16px] font-bold">{m.nickname}</div>
        <div className="text-[13px] text-[var(--s3-muted)]">
          Tim {team} · {dayLabel(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        </div>
      </div>
      {r ? (
        <Pill tone={r.on_time ? "brand" : "warn"}>
          {r.on_time ? "Tepat waktu" : `Terlambat ${minutesLate(r.submitted_at)} menit`}
        </Pill>
      ) : null}
    </div>
  );
  if (!r) {
    return (
      <Stack>
        {head}
        <EmptyState
          title={date === todayStr ? "Laporan hari ini belum dikirim" : "Tidak ada laporan di tanggal ini"}
          body={`Batas kirim 16:30 WIB. ${
            date === todayStr
              ? "Anggota masih bisa mengirim, tetapi akan tercatat terlambat bila melewati batas."
              : "Hari ini dihitung kosong di disiplin laporan."
          }`}
        />
        <FixtureNote />
      </Stack>
    );
  }
  const todoSummary = Array.isArray(r.todo_summary) ? r.todo_summary : [];
  const done = todoSummary.filter((t) => t.done),
    open = todoSummary.filter((t) => !t.done);
  return (
    <Stack>
      {head}
      <StatGrid
        items={[
          { label: "Dikirim", value: hhmm(r.submitted_at), sub: "WIB · batas 16:30" },
          { label: "To-do selesai", value: `${done.length}/${todoSummary.length}` },
          { label: "Output", value: todoSummary.filter((t) => t.output_type && t.done).length },
        ]}
      />
      <TwoCol>
        <Section title="To-do selesai">
          {done.length ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {done.map((t, i) => (
                <li key={i} className="s3-nested flex items-center gap-2.5 px-3.5 py-2.5 text-[13px]">
                  <Check className="size-4 text-[var(--s3-action-text)]" aria-hidden />
                  <span className="flex-1">{t.title}</span>
                  {t.output_type ? <Pill>{t.output_type}</Pill> : null}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Tidak ada" />
          )}
        </Section>
        <Section title="Belum selesai">
          {open.length ? (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {open.map((t, i) => (
                <li key={i} className="s3-nested flex items-center gap-2.5 px-3.5 py-2.5 text-[13px]">
                  <Circle className="size-4 text-[var(--s3-muted)]" aria-hidden />
                  <span className="flex-1">{t.title}</span>
                  <span className="s3-tnum text-[var(--s3-muted)]">{t.progress}%</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Semua to-do selesai" />
          )}
        </Section>
      </TwoCol>
      <TwoCol>
        <Section title="Catatan & rencana besok">
          <p className="s3-nested m-0 px-4 py-3 text-[14px] leading-relaxed">{r.notes || "-"}</p>
        </Section>
        <Section title="Problem & kendala">
          <p className="s3-nested m-0 px-4 py-3 text-[14px] leading-relaxed">{r.problems || "Tidak ada kendala."}</p>
        </Section>
      </TwoCol>
      <p className="m-0 text-[12px] text-[var(--s3-muted)]">
        Isi di atas adalah salinan to-do saat laporan dikirim (todo_summary), bukan data to-do terbaru.
      </p>
      <FixtureNote />
    </Stack>
  );
}

/* ---------- Semua laporan tim di satu tanggal ---------- */
export function DayReportsDetail({ date }: { date: string }) {
  const { open } = useDetail();
  const spv = useSpvData();
  const t = spv?.trend ?? trend();
  const d = t.find((x) => x.day === date);
  const rawReports = spv?.rawReports ?? REPORTS;
  const late = rawReports.filter((r) => r.date === date && !r.on_time).length;
  const totalMembers = spv?.members.length ?? MEMBERS.length;
  return (
    <Stack>
      <StatGrid items={[
        { label: "Terkirim", value: `${d?.reports ?? 0}/${d?.expected ?? totalMembers}` },
        { label: "Tepat waktu", value: d?.onTime ?? 0 },
        { label: "Terlambat", value: late, tone: late ? "warn" as const : undefined },
        { label: "To-do selesai", value: `${d?.done ?? 0}/${d?.total ?? 0}` },
      ]} />
      <DayReportsTable date={date} onOpen={(u) => open({ kind: "report", userId: u, date })} />
      <FixtureNote />
    </Stack>
  );
}

/* ---------- Riwayat aktivitas lengkap ---------- */
const KIND = { laporan: "Laporan", todo: "To-do selesai", acc: "Persetujuan", project: "Proyek" } as const;
export function ActivityDetail() {
  const spv = useSpvData();
  const [who, setWho] = React.useState<string | null>(null);
  const [kind, setKind] = React.useState<"all" | keyof typeof KIND>("all");
  const [date, setDate] = React.useState<string | null>(null);
  const allActivity = spv?.activity ?? ACTIVITY;
  const membersList = spv?.members ?? MEMBERS;
  const rows = allActivity.filter((a) => (!who || a.user_id === who) && (kind === "all" || a.kind === kind) && (!date || a.at.startsWith(date)));
  const groups = [...new Set(rows.map((a) => a.at.slice(0, 10)))];
  return (
    <Stack>
      <div className="flex flex-wrap gap-2">
        <MemberPicker value={who} onChange={setWho} />
        <OptionSelect label="Jenis aktivitas" value={kind} onChange={setKind} options={[{ value: "all", label: "Semua aktivitas" }, ...Object.entries(KIND).map(([value, label]) => ({ value: value as keyof typeof KIND, label }))]} />
        <DateFilter value={date} onChange={setDate} />
        <span className="ml-auto self-center text-[13px] text-[var(--s3-muted)]">{rows.length} aktivitas</span>
      </div>
      {groups.length ? groups.slice(0, 12).map((g) => (
        <Section key={g} title={dayLabel(g, { weekday: "long", day: "numeric", month: "long" })}>
          <ol className="m-0 flex list-none flex-col p-0">
            {rows.filter((a) => a.at.startsWith(g)).map((a, i) => {
              const m = membersList.find((x) => x.id === a.user_id);
              const nick = m?.nickname ?? "Anggota";
              return (
                <li key={i} className="flex items-center gap-3 border-b border-[var(--s3-border)] py-2.5 text-[13px] last:border-0">
                  <span className="s3-tnum w-12 shrink-0 text-[var(--s3-muted)]">{hhmm(a.at)}</span>
                  <Avatar name={nick} src={m?.avatar_url} size={28} />
                  <span className="min-w-0 flex-1"><strong>{nick}</strong> {a.kind === "laporan" ? "mengirim laporan" : a.kind === "acc" ? (a.meta === "disetujui" ? "mendapat ACC untuk" : "ditolak untuk") : "menyelesaikan"} {a.kind !== "laporan" ? <strong>{a.title}</strong> : null}</span>
                  <Pill tone={a.kind === "laporan" ? (a.meta === "Terlambat" ? "warn" : "brand") : a.kind === "acc" ? (a.meta === "ditolak" ? "bad" : "brand") : "neutral"}>{a.kind === "laporan" ? a.meta : KIND[a.kind]}</Pill>
                </li>
              );
            })}
          </ol>
        </Section>
      )) : <EmptyState title="Tidak ada aktivitas" body="Ubah filter anggota, jenis, atau tanggal." />}
      {groups.length > 12 ? <p className="m-0 text-[12px] text-[var(--s3-muted)]">Menampilkan 12 hari terakhir. Pilih tanggal untuk hari lain.</p> : null}
      <FixtureNote />
    </Stack>
  );
}
