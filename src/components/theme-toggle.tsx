"use client";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";

const ORDER = ["system", "light", "dark"] as const;
const LABEL = { system: "Ikut perangkat", light: "Terang", dark: "Gelap" };

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const current = (mounted ? theme : "system") as (typeof ORDER)[number];
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const Icon = current === "light" ? Sun : current === "dark" ? Moon : Monitor;
  return (
    <button className="btn-ghost h-8 px-2" onClick={() => setTheme(next)} title={`Tema: ${LABEL[current]}`} aria-label="Ganti tema">
      <Icon className="size-4" />
    </button>
  );
}

export function ThemeSelect() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <div className="inline-flex rounded-lg border border-line p-0.5 bg-surface">
      {ORDER.map((t) => (
        <button
          key={t}
          onClick={() => setTheme(t)}
          className={`h-8 px-3 rounded-md text-[13px] cursor-pointer tap ${mounted && theme === t ? "bg-black/[.06] dark:bg-white/10 font-medium" : "text-muted"}`}
        >
          {LABEL[t]}
        </button>
      ))}
    </div>
  );
}
