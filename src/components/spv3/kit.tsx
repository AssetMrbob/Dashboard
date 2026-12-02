"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Potongan tata letak bersama untuk isi modal analitis. */
export function Section({ title, action, children, className }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-[15px] font-bold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StatGrid({ items }: { items: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: "warn" | "bad" }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
      {items.map((it) => (
        <div key={it.label} className="s3-nested px-4 py-3.5">
          <div className="text-[12px] font-semibold text-[var(--s3-muted)]">{it.label}</div>
          <div className={cn("s3-tnum mt-1.5 text-[24px] font-bold tracking-tight", it.tone === "warn" && "text-[var(--s3-warn)]", it.tone === "bad" && "text-[var(--s3-bad)]")}>{it.value}</div>
          {it.sub ? <div className="mt-0.5 text-[12px] text-[var(--s3-muted)]">{it.sub}</div> : null}
        </div>
      ))}
    </div>
  );
}

export function Pill({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "warn" | "bad" | "ok"; children: React.ReactNode }) {
  const map = {
    neutral: "bg-[var(--s3-nested)] text-[var(--s3-muted)]",
    brand: "bg-[var(--s3-soft)] text-[var(--s3-action-text)]",
    warn: "bg-[var(--s3-warn-soft)] text-[var(--s3-warn)]",
    bad: "bg-[var(--s3-bad-soft)] text-[var(--s3-bad)]",
    ok: "bg-[var(--s3-soft)] text-[var(--s3-action-text)]",
  } as const;
  return <span className={cn("inline-flex h-6 items-center whitespace-nowrap rounded-md px-2 text-[12px] font-semibold", map[tone])}>{children}</span>;
}

export function TwoCol({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-6 lg:grid-cols-2">{children}</div>;
}

export function Stack({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-7">{children}</div>;
}

import { useSpvData } from "./data-context";

export function FixtureNote() {
  const spv = useSpvData();
  if (spv?.isLive) {
    return (
      <p className="m-0 mt-8 text-[12px] text-[var(--s3-muted)]">
        Data terverifikasi langsung dari sistem operasional (Live).
      </p>
    );
  }
  return <p className="m-0 mt-8 text-[12px] text-[var(--s3-muted)]">Semua angka di jendela ini adalah DATA CONTOH.</p>;
}
