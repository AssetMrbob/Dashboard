"use client";

import * as React from "react";
import { DayPicker } from "react-day-picker";
import { id } from "react-day-picker/locale";
import { cn } from "@/lib/utils";

/** Calendar shadcn/ui (react-day-picker) dengan gaya token SPV v3. */
export function Calendar({ className, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={id}
      showOutsideDays
      className={cn("p-1 text-[13px] text-[var(--s3-text)]", className)}
      classNames={{
        months: "flex flex-col",
        month: "space-y-2",
        month_caption: "flex h-9 items-center justify-center font-bold",
        nav: "absolute inset-x-1 top-1 flex justify-between",
        button_previous: "s3-focus grid size-9 place-items-center rounded-lg hover:bg-[var(--s3-soft)] cursor-pointer",
        button_next: "s3-focus grid size-9 place-items-center rounded-lg hover:bg-[var(--s3-soft)] cursor-pointer",
        weekdays: "flex",
        weekday: "w-10 text-center text-[11px] font-semibold text-[var(--s3-muted)]",
        week: "flex",
        day: "size-10 p-0 text-center",
        day_button: "s3-focus size-10 rounded-lg hover:bg-[var(--s3-soft)] cursor-pointer",
        selected: "[&>button]:bg-[var(--s3-action)] [&>button]:text-[var(--s3-on-action)]",
        range_middle: "[&>button]:bg-[var(--s3-soft)] [&>button]:text-[var(--s3-text)]",
        today: "[&>button]:ring-2 [&>button]:ring-[var(--s3-brand)]",
        outside: "opacity-40",
        disabled: "opacity-30",
        root: "relative",
      }}
      {...props}
    />
  );
}
