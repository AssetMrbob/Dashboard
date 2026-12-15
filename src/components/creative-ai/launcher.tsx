"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, History, Maximize2, SquarePen, X } from "lucide-react";
import { TooltipProvider, Hint } from "@/components/ui/tooltip";
import { CreativeAILogo } from "./logo";
import { ChatView, iconBtn } from "./chat-view";
import { HistoryList } from "./history";
import { MemoryDialog } from "./memory-dialog";
import { useCreativeAi, WORKSPACE } from "./provider";
import "./creative-ai.css";

/** Tinggi area terlihat di ponsel, supaya composer tidak tertutup keyboard virtual. */
export function useVisibleViewport(active: boolean) {
  const [box, setBox] = React.useState<{ height: number; top: number } | null>(null);
  React.useEffect(() => {
    const vv = window.visualViewport; if (!active || !vv) return;
    const update = () => setBox(window.matchMedia("(max-width: 767px)").matches ? { height: vv.height, top: vv.offsetTop } : null);
    update(); vv.addEventListener("resize", update); vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); };
  }, [active]);
  return box ? { height: box.height, top: box.top } : undefined;
}

export function CreativeAiLauncher() {
  const ai = useCreativeAi(), { open, setOpen } = ai, router = useRouter();
  const [history, setHistory] = React.useState(false);
  const button = React.useRef<HTMLButtonElement>(null), panel = React.useRef<HTMLElement>(null), wasOpen = React.useRef(false);
  const visible = ai.launcher && !!ai.user, shown = visible && open;
  const box = useVisibleViewport(shown);
  React.useEffect(() => { if (!visible) return; document.documentElement.dataset.creativeAi = ""; return () => { delete document.documentElement.dataset.creativeAi; }; }, [visible]);
  React.useEffect(() => { if (wasOpen.current && !shown && visible) button.current?.focus(); wasOpen.current = shown; if (!shown) setHistory(false); }, [shown, visible]);
  // Ponsel: panel memenuhi layar, jadi gulir halaman di belakangnya dikunci.
  React.useEffect(() => { if (!shown || !window.matchMedia("(max-width: 767px)").matches) return; const old = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = old; }; }, [shown]);
  if (!visible) return ai.user ? <MemoryDialog /> : null;
  const expand = () => { const dark = document.documentElement.dataset.spv3 === "dark"; router.push(WORKSPACE + (dark ? "?tema=gelap" : "")); };
  return <TooltipProvider delayDuration={200}>
    {!shown && <Hint label="Creative AI" side="left"><button ref={button} type="button" onClick={() => setOpen(true)} aria-label="Buka Creative AI" aria-haspopup="dialog" aria-expanded={false} className="cai-launcher s3-focus fixed z-[35] grid size-[52px] cursor-pointer place-items-center rounded-full bg-[var(--s3-action,#13c4e9)] hover:bg-[var(--s3-action-hover,#0db0d2)] md:size-14"><CreativeAILogo variant="floating" size={34} /></button></Hint>}
    {shown && <section ref={panel} role="dialog" aria-label="Creative AI" style={box} onKeyDown={(e) => { if (e.key === "Escape" && !e.defaultPrevented && panel.current?.contains(e.target as Node)) setOpen(false); }}
      className="cai cai-panel fixed inset-x-0 top-0 z-[45] flex h-dvh flex-col bg-[var(--s3-card)] text-[var(--s3-text)] md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:h-[min(680px,calc(100dvh-3rem))] md:w-[min(420px,calc(100vw-3rem))] md:rounded-[20px] md:border md:border-[var(--s3-border)] md:shadow-[0_24px_60px_-20px_rgb(0_0_0/.38)]">
      <header className="flex shrink-0 items-center gap-0.5 border-b border-[var(--s3-border)] py-2 pl-3.5 pr-2 pt-[max(.5rem,env(safe-area-inset-top))]">
        {history ? <button type="button" className={iconBtn} aria-label="Kembali ke chat" onClick={() => setHistory(false)}><ArrowLeft className="size-[18px]" /></button> : <CreativeAILogo size={28} className="shrink-0" />}
        <h2 className="min-w-0 flex-1 truncate pl-2 text-[15px] font-bold">{history ? "Riwayat chat" : ai.chat.title ?? "Creative AI"}</h2>
        <Hint label="Chat baru"><button type="button" className={iconBtn} disabled={!!ai.busy} aria-label="Chat baru" onClick={() => { ai.newChat(); setHistory(false); }}><SquarePen className="size-[18px]" /></button></Hint>
        {!history && <Hint label="Riwayat"><button type="button" className={iconBtn} aria-label="Riwayat chat" onClick={() => setHistory(true)}><History className="size-[18px]" /></button></Hint>}
        <Hint label="Layar penuh"><button type="button" className={iconBtn} aria-label="Buka layar penuh" onClick={expand}><Maximize2 className="size-[17px]" /></button></Hint>
        <Hint label="Tutup"><button type="button" className={iconBtn} aria-label="Tutup Creative AI" onClick={() => setOpen(false)}><X className="size-5" /></button></Hint>
      </header>
      {history ? <div className="flex min-h-0 flex-1 flex-col p-3"><HistoryList onPick={() => setHistory(false)} /></div> : <ChatView autoFocus />}
    </section>}
    <MemoryDialog />
  </TooltipProvider>;
}
