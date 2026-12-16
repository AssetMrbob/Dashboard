"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Hint, TooltipProvider } from "@/components/ui/tooltip";
import { CreativeAILogo } from "./logo";
import { useCreativeAi } from "./provider";
import "./creative-ai.css";

const QuickChatPanel = dynamic(() => import("./panel"), { ssr: false });
const MemoryDialog = dynamic(() => import("./memory-dialog").then((m) => m.MemoryDialog), { ssr: false });

export function CreativeAiLauncher() {
  const ai = useCreativeAi(), { open, setOpen } = ai;
  const button = React.useRef<HTMLButtonElement>(null), wasOpen = React.useRef(false), [memoryUsed, setMemoryUsed] = React.useState(false);
  const visible = ai.launcher && !!ai.user, shown = visible && open;
  React.useEffect(() => { if (!visible) return; document.documentElement.dataset.creativeAi = ""; return () => { delete document.documentElement.dataset.creativeAi; }; }, [visible]);
  React.useEffect(() => { if (wasOpen.current && !shown && visible) button.current?.focus(); wasOpen.current = shown; }, [shown, visible]);
  React.useEffect(() => { if (ai.memoryOpen) setMemoryUsed(true); }, [ai.memoryOpen]);
  // Ponsel: tombol minggir saat menggulir ke bawah supaya isi tidak tertutup, muncul lagi saat ke atas.
  const [tucked, setTucked] = React.useState(false);
  React.useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => { const y = window.scrollY; if (Math.abs(y - last) < 8) return; setTucked(y > last && y > 40); last = y; };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const memory = ai.user && memoryUsed ? <MemoryDialog /> : null;
  if (!visible) return memory;
  return <TooltipProvider delayDuration={200}>
    {shown ? <QuickChatPanel /> : <Hint label="Creative AI" side="left"><button ref={button} type="button" onClick={() => setOpen(true)} aria-label="Buka Creative AI" aria-haspopup="dialog" aria-expanded={false} data-tucked={tucked || undefined} className="cai-launcher s3-focus fixed z-[35] grid size-11 cursor-pointer place-items-center rounded-full bg-[var(--s3-action,#13c4e9)] hover:bg-[var(--s3-action-hover,#0db0d2)] md:size-14"><CreativeAILogo variant="floating" size={30} /></button></Hint>}
    {memory}
  </TooltipProvider>;
}
