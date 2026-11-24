"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function PeriodSelect({ value, options }: { value: string; options: { id: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <select className="input w-auto glass glass-strong" value={value} aria-label="Periode" aria-busy={pending}
      onChange={(e) => start(() => router.push(`/leaderboard?p=${e.target.value}`))}>
      {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}
