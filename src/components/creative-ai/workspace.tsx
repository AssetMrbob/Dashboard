"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Brain, Ghost, PanelLeftClose, PanelLeftOpen, Settings2, SquarePen, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { cn } from "@/lib/utils";
import { CreativeAIBrand } from "./logo";
import { ChatView, iconBtn } from "./chat-view";
import { ConversationMenu, HistoryList } from "./history";
import { useCreativeAi, WORKSPACE } from "./provider";
import { useVisibleViewport } from "./use-viewport";

const row = "s3-focus flex min-h-10 w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-[13.5px] font-medium hover:bg-[var(--s3-soft)] disabled:cursor-default disabled:opacity-50";
const ROLE = { super_admin: "SPV", leader: "Leader", member: "Staff" } as const;

export function CreativeAiWorkspace({ home }: { home: string }) {
  const ai = useCreativeAi(), { chat, openConversation, user } = ai, router = useRouter();
  const [side, setSide] = React.useState(true), [drawer, setDrawer] = React.useState(false), loaded = React.useRef(false);
  const box = useVisibleViewport(true);
  React.useEffect(() => { try { setSide(localStorage.getItem("creative-ai-sidebar") !== "0"); } catch { /* abaikan */ } }, []);
  const toggle = () => setSide((s) => { try { localStorage.setItem("creative-ai-sidebar", s ? "0" : "1"); } catch { /* abaikan */ } return !s; });
  // ?c=<id> memudahkan membuka lagi percakapan sendiri; kepemilikan tetap dicek server.
  React.useEffect(() => { if (!user || loaded.current) return; loaded.current = true; const id = new URLSearchParams(location.search).get("c"); if (id && id !== chat.id) void openConversation(id); }, [user, chat.id, openConversation]);
  React.useEffect(() => { if (!loaded.current) return; const u = new URL(location.href); if (u.pathname.replace(/\/$/, "") !== WORKSPACE) return; if (chat.id) u.searchParams.set("c", chat.id); else u.searchParams.delete("c"); window.history.replaceState(null, "", u); }, [chat.id]);
  React.useEffect(() => { if (!drawer) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); }; document.addEventListener("keydown", k); return () => document.removeEventListener("keydown", k); }, [drawer]);

  const sidebar = (close?: () => void) => <div className="flex h-full min-h-0 flex-col gap-1.5 p-3">
    <div className="mb-1 flex items-center justify-between gap-2 pl-1"><CreativeAIBrand size={30} tagline /><button type="button" className={iconBtn} aria-label={close ? "Tutup riwayat" : "Sembunyikan riwayat"} onClick={close ?? toggle}>{close ? <X className="size-5" /> : <PanelLeftClose className="size-[18px]" />}</button></div>
    <button type="button" disabled={!!ai.busy} className={cn(row, "bg-[var(--s3-action)] font-semibold text-[var(--s3-on-action)] hover:bg-[var(--s3-action-hover)]")} onClick={() => { ai.newChat(); close?.(); }}><SquarePen className="size-4" />Chat baru</button>
    <button type="button" disabled={!!ai.busy} className={row} onClick={() => { ai.newChat(true); close?.(); }}><Ghost className="size-4" />Temporary Chat</button>
    <div className="mt-1 flex min-h-0 flex-1 flex-col"><HistoryList onPick={close} /></div>
    <div className="shrink-0 border-t border-[var(--s3-border)] pt-1.5">
      <button type="button" className={row} onClick={() => ai.setMemoryOpen(true)}><Brain className="size-4" />Personal Memory{!ai.memoryEnabled && <span className="ml-auto text-[12px] font-normal text-[var(--s3-muted)]">Mati</span>}</button>
      {user?.role === "super_admin" && <button type="button" className={row} onClick={() => router.push("/preview-dashboard/creative-ai-management")}><Settings2 className="size-4" />Creative AI Management</button>}
      {user && <div className="flex items-center gap-2.5 px-2.5 py-2"><Avatar name={user.name} url={user.avatar} size={30} /><span className="min-w-0"><strong className="block truncate text-[13.5px] font-semibold">{user.name}</strong><span className="block text-[12px] text-[var(--s3-muted)]">{ROLE[user.role]}</span></span></div>}
    </div>
  </div>;

  return <div style={box} className="cai fixed inset-x-0 top-0 z-40 flex h-dvh min-w-0 overflow-hidden bg-[var(--s3-card)] md:static md:z-auto md:h-[var(--cai-h,calc(100dvh-8.5rem))] md:min-h-[460px] md:rounded-[20px] md:border md:border-[var(--s3-border)]">
    {side && <aside aria-label="Riwayat Creative AI" className="hidden w-[292px] shrink-0 border-r border-[var(--s3-border)] lg:block">{sidebar()}</aside>}
    {drawer && <div className="absolute inset-0 z-10 flex"><aside aria-label="Riwayat Creative AI" className="w-[min(320px,86%)] border-r border-[var(--s3-border)] bg-[var(--s3-card)] pt-[env(safe-area-inset-top)]">{sidebar(() => setDrawer(false))}</aside><button type="button" aria-label="Tutup riwayat" className="flex-1 bg-[var(--s3-overlay)]" onClick={() => setDrawer(false)} /></div>}
    <section aria-label="Percakapan" className="flex min-w-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center gap-1 border-b border-[var(--s3-border)] px-2 py-2 pt-[max(.5rem,env(safe-area-inset-top))]">
        <button type="button" className={cn(iconBtn, "md:hidden")} aria-label="Kembali ke dashboard" onClick={() => router.push(home)}><ArrowLeft className="size-5" /></button>
        <button type="button" className={cn(iconBtn, "lg:hidden")} aria-label="Buka riwayat" onClick={() => setDrawer(true)}><PanelLeftOpen className="size-[18px]" /></button>
        {!side && <button type="button" className={cn(iconBtn, "hidden lg:grid")} aria-label="Tampilkan riwayat" onClick={toggle}><PanelLeftOpen className="size-[18px]" /></button>}
        <h1 className="m-0 min-w-0 flex-1 truncate px-1.5 text-[15px] font-semibold">{chat.temporary ? "Temporary Chat" : chat.title ?? "Creative AI"}</h1>
        {chat.archived && <span className="shrink-0 text-[12px] text-[var(--s3-muted)]">Diarsipkan</span>}
        {chat.id && <ConversationMenu key={chat.id + chat.title} item={{ id: chat.id, title: chat.title ?? "Percakapan", archived_at: chat.archived ? "1" : null }} />}
        <button type="button" className={iconBtn} disabled={!!ai.busy} aria-label="Chat baru" title="Chat baru" onClick={() => ai.newChat()}><SquarePen className="size-[18px]" /></button>
      </header>
      {user ? <ChatView wide autoFocus /> : <p role="status" className="p-6 text-[14px] text-[var(--s3-muted)]">Memuat Creative AI…</p>}
    </section>
  </div>;
}
