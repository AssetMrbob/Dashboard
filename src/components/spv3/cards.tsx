"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronRight, Zap } from "lucide-react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { CountUp } from "./count-up";
import { liftHover } from "./motion";
import type { MemberStat } from "./stats";
import type { Insight } from "./insights";

/** Permukaan kartu yang bisa diklik (seluruh kartu adalah satu tombol). */
export function CardButton({ className, children, onClick, label }: { className?: string; children: React.ReactNode; onClick: () => void; label: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button" onClick={onClick} aria-label={label}
      whileHover={reduce ? undefined : liftHover}
      className={cn("s3-surface s3-focus cursor-pointer text-left transition-shadow duration-200 hover:shadow-[var(--s3-shadow-hover)]", className)}
    >
      {children}
    </motion.button>
  );
}

export function MetricCard({ label, value, suffix, total, indicator, onOpen, className, compactOnMobile, dense, empty = false }: {
  label: string; value: number; suffix?: string; total?: number; indicator?: React.ReactNode; onOpen: () => void; className?: string; compactOnMobile?: boolean;
  /** HP: kartu pendek tanpa ikon samping, supaya empat angka muat ringkas. */
  dense?: boolean;
  /** Belum ada data untuk dihitung: tampilkan "–" alih-alih angka. */
  empty?: boolean;
}) {
  return (
    <CardButton
      onClick={onOpen}
      label={empty ? `${label}: belum ada data. Buka detail` : `${label}: ${value}${total !== undefined ? ` dari ${total}` : ""}${suffix ?? ""}. Buka detail`}
      className={cn(
        "flex min-h-[112px] items-center justify-between gap-3 p-4",
        compactOnMobile && "max-sm:col-span-2 max-sm:min-h-[64px] max-sm:items-center max-sm:py-3.5 max-sm:px-4",
        dense && "max-md:min-h-[64px] max-md:p-3",
        className
      )}
    >
      <span className={cn("min-w-0 flex flex-col justify-center", compactOnMobile && "max-sm:flex-row max-sm:items-baseline max-sm:gap-3")}>
        <span className={cn("block text-[13px] font-semibold leading-tight text-[var(--s3-muted)]", dense && "max-md:text-[11px]")}>{label}</span>
        <strong className={cn("mt-1.5 block text-[30px] font-bold leading-none tracking-[-0.03em]", compactOnMobile && "max-sm:mt-0 max-sm:text-[24px]", dense && "max-md:mt-1 max-md:text-[22px]")}>
          {empty ? "–" : <CountUp value={value} suffix={suffix} />}
          {!empty && total !== undefined ? <span className="text-[18px] font-semibold text-[var(--s3-muted)]">/{total}</span> : null}
        </strong>
      </span>
      {indicator && !empty ? <span aria-hidden className={cn("flex shrink-0 items-center justify-center", dense && "max-md:hidden")}>{indicator}</span> : null}
    </CardButton>
  );
}

const STATUS = {
  tepat: { text: "Sudah lapor", cls: "text-[var(--s3-muted)]" },
  telat: { text: "Lapor terlambat", cls: "text-[var(--s3-warn)]" },
  belum: { text: "Belum lapor", cls: "text-[var(--s3-bad)]" },
};
const ABSEN_TEXT = { sakit: "Sakit", izin: "Izin", cuti: "Cuti" } as const;
export function reportStatus(s: MemberStat) {
  if (s.todayReport) return s.todayReport.on_time ? STATUS.tepat : STATUS.telat;
  if (s.absentToday) return { text: ABSEN_TEXT[s.absentToday], cls: "text-[var(--s3-muted)]" };
  return STATUS.belum;
}

export function MemberCard({ s, onOpen }: { s: MemberStat; onOpen: () => void }) {
  const st = reportStatus(s);
  const pct = s.todayTotal ? Math.round((s.todayDone / s.todayTotal) * 100) : 0;
  return (
    <CardButton onClick={onOpen} label={`${s.profile.nickname}, tim ${s.teamName}. ${st.text}. To-do ${s.todayDone} dari ${s.todayTotal}. Disiplin ${s.discipline}%. Buka detail`}
      className="min-w-0 rounded-[18px] bg-[var(--s3-nested)] p-3.5 shadow-none">
      <span className="flex items-center gap-2.5">
        <Avatar name={s.profile.nickname} src={s.profile.avatar_url} size={38} />
        <span className="min-w-0">
          <strong className="block truncate text-[14px]">{s.profile.nickname}</strong>
          <span className="text-[12px] text-[var(--s3-muted)]">{s.teamName}</span>
        </span>
      </span>
      <span className={cn("mt-3 block text-[12px] font-semibold", st.cls)}>{st.text}</span>
      <span className="s3-tnum mt-2 flex justify-between text-[13px]">
        <span><strong>{s.todayDone}/{s.todayTotal}</strong> <span className="text-[var(--s3-muted)]">to-do</span></span>
        <span><strong>{s.discipline}%</strong> <span className="text-[var(--s3-muted)] max-[420px]:hidden">disiplin</span></span>
      </span>
      <Progress value={pct} className="mt-2 h-1.5" aria-label={`To-do selesai ${pct}%`} />
    </CardButton>
  );
}

export function TeamCard({ name, discipline, sent, members, todayDone, todayTotal, onOpen }: {
  name: string; discipline: number; sent: number; members: number; todayDone: number; todayTotal: number; onOpen: () => void;
}) {
  return (
    <CardButton onClick={onOpen} label={`Tim ${name}: disiplin ${discipline}%, lapor hari ini ${sent} dari ${members}, to-do hari ini ${todayDone} dari ${todayTotal}. Buka detail`} className="p-5">
      <span className="flex items-baseline justify-between gap-2">
        <strong className="text-[16px]">{name}</strong>
        <span className="text-[12px] text-[var(--s3-muted)]">Disiplin laporan</span>
      </span>
      <strong className="mt-2.5 block text-[32px] font-bold leading-none tracking-[-0.03em]"><CountUp value={discipline} suffix="%" /></strong>
      <Progress value={discipline} className="mt-3" aria-label={`Disiplin ${discipline}%`} />
      <span className="s3-tnum mt-3.5 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
        <span><span className="text-[var(--s3-muted)]">Lapor hari ini</span> <strong>{sent}/{members}</strong></span>
        <span><span className="text-[var(--s3-muted)]">To-do hari ini</span> <strong>{todayDone}/{todayTotal}</strong></span>
      </span>
    </CardButton>
  );
}

const SEV = { bad: "var(--s3-bad)", warn: "var(--s3-warn-fill)", info: "var(--s3-brand)" } as const;
export function InsightPanel({ items, onOpen }: { items: Insight[]; onOpen: (id: string) => void }) {
  return (
    <Card className="flex min-w-0 flex-1 basis-[300px] flex-col">
      <CardHeader className="justify-start gap-2">
        <Zap className="size-[18px] text-[var(--s3-action-text)]" aria-hidden />
        <CardTitle>Insight</CardTitle>
      </CardHeader>
      <div className="flex flex-1 flex-col justify-center gap-2 p-5 pt-3">
        {items.slice(0, 3).map((i) => (
          <button key={i.id} type="button" onClick={() => onOpen(i.id)}
            className="s3-focus flex min-h-[58px] cursor-pointer items-center gap-3 rounded-[16px] bg-[var(--s3-nested)] px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--s3-soft)]">
            <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: SEV[i.severity] }} />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-bold">{i.title}</span>
              <span className="block text-[12px] text-[var(--s3-muted)]">{i.hint}</span>
            </span>
            <ChevronRight className="size-4 shrink-0" aria-hidden />
          </button>
        ))}
      </div>
    </Card>
  );
}

/** Perbandingan dua tim dalam satu kartu (menggantikan dua TeamCard terpisah). */
export function TeamCompare({ teams, onOpen }: { teams: { id: string; name: string; discipline: number; sent: number; members: number; todayDone: number; todayTotal: number }[]; onOpen: (id: string) => void }) {
  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader><CardTitle>Perbandingan tim</CardTitle></CardHeader>
      <div className="flex flex-1 flex-col justify-center gap-2 p-5 pt-3">
        {teams.map((t) => {
          const todo = t.todayTotal ? Math.round((t.todayDone / t.todayTotal) * 100) : 0;
          return (
            <button key={t.id} type="button" onClick={() => onOpen(t.id)}
              aria-label={`Tim ${t.name}: disiplin ${t.discipline}%, lapor hari ini ${t.sent} dari ${t.members}, to-do hari ini ${t.todayDone} dari ${t.todayTotal}. Buka detail`}
              className="s3-focus flex cursor-pointer flex-col gap-2 rounded-[16px] bg-[var(--s3-nested)] px-3.5 py-3 text-left transition-colors duration-150 hover:bg-[var(--s3-soft)]">
              <span className="flex items-baseline justify-between gap-2">
                <strong className="text-[15px]">{t.name}</strong>
                <span className="s3-tnum text-[12px] text-[var(--s3-muted)]">Lapor hari ini <strong className="text-[var(--s3-text)]">{t.sent}/{t.members}</strong></span>
              </span>
              <span className="s3-tnum grid grid-cols-[96px_1fr_44px] items-center gap-x-3 gap-y-1.5 text-[12px]">
                <span className="text-[var(--s3-muted)]">Disiplin</span><Progress value={t.discipline} className="h-2" aria-hidden /><strong className="text-right text-[14px]">{t.discipline}%</strong>
                <span className="text-[var(--s3-muted)]">To-do hari ini</span><Progress value={todo} className="h-2" aria-hidden /><strong className="text-right text-[14px]">{t.todayDone}/{t.todayTotal}</strong>
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
