"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, History, Maximize2, SquarePen, X } from "lucide-react";
import { Hint, TooltipProvider } from "@/components/ui/tooltip";
import { CreativeAILogo } from "./logo";
import { ChatView, iconBtn } from "./chat-view";
import { HistoryList } from "./history";
import { useCreativeAi, WORKSPACE } from "./provider";
import { useVisibleViewport } from "./use-viewport";

/** Quick Chat. Dimuat hanya saat dibuka agar halaman dashboard tidak bertambah berat. */
export default function QuickChatPanel() {
  const ai = useCreativeAi(), { setOpen } = ai, router = useRouter();
  const [history, setHistory] = React.useState(false), panel = React.useRef<HTMLElement>(null), box = useVisibleViewport(true);
  // Ponsel: panel memenuhi layar, jadi gulir halaman di belakangnya dikunci.
  React.useEffect(() => { if (!window.matchMedia("(max-width: 767px)").matches) return; const old = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = old; }; }, []);
  const expand = () => { const dark = document.documentElement.dataset.spv3 === "dark"; router.push(WORKSPACE + (dark ? "?tema=gelap" : "")); };
  return <TooltipProvider delayDuration={200}>
    <section ref={panel} role="dialog" aria-label="Creative AI" style={box} onKeyDown={(e) => { if (e.key === "Escape" && !e.defaultPrevented && panel.current?.contains(e.target as Node)) setOpen(false); }}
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
    </section>
  </TooltipProvider>;
}
