"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CustomDropdown } from "@/components/custom-dropdown";

export function PeriodSelect({ value, options }: { value: string; options: { id: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div className="w-56 sm:w-64">
      <CustomDropdown
        value={value}
        onChange={(val) => {
          if (val) start(() => router.push(`/leaderboard?p=${val}`));
        }}
        options={options.map((o) => ({ value: o.id, label: o.label }))}
        clearable={false}
        size="sm"
        disabled={pending}
        triggerClassName="glass glass-strong font-semibold h-9"
      />
    </div>
  );
}
