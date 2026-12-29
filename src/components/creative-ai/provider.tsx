"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { launcherVisible, openItemKey } from "@/lib/creative-ai/pages";
import { creativeAiMessage, type ChatMessage, type ConversationItem, type PageContext, type Quota, type StreamEvent } from "@/lib/creative-ai/types";
import type { Role } from "@/lib/types";

const API = "/api/creative-ai";
export const WORKSPACE = "/preview-dashboard/creative-ai";
export type AiUser = { id: string; name: string; avatar: string | null; role: Role; teamSlug: string | null };
type Notice = { text: string; retry: string | null };
type Chat = { id: string | null; title: string | null; archived: boolean; temporary: boolean; messages: ChatMessage[]; hidden: number; loading: boolean };
const EMPTY: Chat = { id: null, title: null, archived: false, temporary: false, messages: [], hidden: 0, loading: false };

/** Percakapan terakhir per naskah/QC, disimpan di browser ini saja (maks. 100 item). */
const ITEM_CHATS = "creative-ai-item-chats";
function itemChats(uid: string): [string, string][] {
  try { const saved = JSON.parse(localStorage.getItem(ITEM_CHATS) ?? "null") as { uid?: string; chats?: [string, string][] } | null; return saved?.uid === uid && Array.isArray(saved.chats) ? saved.chats : []; } catch { return []; }
}
function saveItemChats(uid: string, chats: [string, string][]) { try { localStorage.setItem(ITEM_CHATS, JSON.stringify({ uid, chats: chats.slice(-100) })); } catch { /* penyimpanan tidak tersedia */ } }

export class ApiError extends Error { constructor(readonly code: string, message: string, readonly quota?: Quota | null) { super(message); } }
/** Sesi habis dialihkan middleware ke /login; redirect manual membuatnya terbaca sebagai 401. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(API + path, { redirect: "manual", cache: "no-store", ...init, headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}) } }).catch(() => { throw new ApiError("network", "Koneksi terputus. Coba lagi."); });
  if (r.type === "opaqueredirect" || r.status === 401) throw new ApiError("unauthenticated", creativeAiMessage("unauthenticated"));
  const body = (await r.json().catch(() => null)) as (T & { error?: string; message?: string; quota?: Quota }) | null;
  if (!r.ok || !body) throw new ApiError(body?.error ?? "server", body?.message ?? creativeAiMessage("server"), body?.quota);
  return body;
}

function useCreativeAiState() {
  const pathname = usePathname();
  const [search, setSearch] = React.useState("");
  const params = React.useMemo(() => new URLSearchParams(search), [search]);
  const inWorkspace = pathname.replace(/\/$/, "") === WORKSPACE;
  const [user, setUser] = React.useState<AiUser | null>(null);
  const [ready, setReady] = React.useState(false);
  const [quota, setQuota] = React.useState<Quota | null>(null);
  const [memoryEnabled, setMemoryEnabled] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [chat, setChat] = React.useState<Chat>(EMPTY);
  const [draft, setDraft] = React.useState("");
  const [busy, setBusy] = React.useState<{ requestId: string; label: string; stopping: boolean } | null>(null);
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [memoryToast, setMemoryToast] = React.useState<string | null>(null);
  const [context, setContext] = React.useState<PageContext | null>(null);
  const [useContext, setUseContext] = React.useState(true);
  const [lists, setLists] = React.useState<{ active: ConversationItem[] | null; archived: ConversationItem[] | null }>({ active: null, archived: null });
  const [memoryOpen, setMemoryOpen] = React.useState(false);
  const uid = React.useRef<string | null>(null), abort = React.useRef<AbortController | null>(null), running = React.useRef<string | null>(null), epoch = React.useRef(0);
  const chatRef = React.useRef(chat); React.useEffect(() => { chatRef.current = chat; }, [chat]);

  // Konteks mengikuti halaman dashboard terakhir; tetap dipakai saat pindah ke layar penuh.
  const here = pathname + (search ? `?${search}` : "");
  const [path, setPath] = React.useState(inWorkspace ? "/" : here);
  React.useEffect(() => { if (!inWorkspace) setPath(here); }, [here, inWorkspace]);

  const storeActive = React.useCallback((id: string | null) => { try { if (id && uid.current) sessionStorage.setItem("creative-ai-active", `${uid.current}:${id}`); else sessionStorage.removeItem("creative-ai-active"); } catch { /* penyimpanan tidak tersedia */ } }, []);
  /** Bersihkan seluruh state akun: dipakai saat logout, sesi habis, atau akun berganti. */
  const reset = React.useCallback(() => {
    epoch.current++; abort.current?.abort(); abort.current = null; running.current = null; uid.current = null;
    setUser(null); setReady(false); setQuota(null); setOpen(false); setChat(EMPTY); setDraft(""); setBusy(null); setNotice(null); setMemoryToast(null); setContext(null); setLists({ active: null, archived: null }); setMemoryOpen(false); setUseContext(true);
    try { sessionStorage.removeItem("creative-ai-active"); } catch { /* abaikan */ }
  }, []);
  const onError = React.useCallback((e: unknown) => { if (e instanceof ApiError && e.code === "unauthenticated") reset(); return e instanceof ApiError ? e.message : creativeAiMessage("server"); }, [reset]);

  const loadList = React.useCallback(async (archived: boolean) => {
    const at = epoch.current;
    try { const r = await api<{ items: ConversationItem[] }>(`/conversations${archived ? "?archived=1" : ""}`); if (at === epoch.current) setLists((l) => ({ ...l, [archived ? "archived" : "active"]: r.items })); } catch (e) { onError(e); }
  }, [onError]);

  const openConversation = React.useCallback(async (id: string, quiet = false) => {
    if (running.current) return;
    const at = ++epoch.current;
    setNotice(null); if (!quiet) setChat({ ...EMPTY, id, loading: true });
    try {
      const r = await api<{ conversation: ConversationItem; messages: ChatMessage[]; hidden: number }>(`/conversations/${id}`);
      if (at !== epoch.current) return;
      setChat({ id, title: r.conversation.title, archived: !!r.conversation.archived_at, temporary: false, messages: r.messages, hidden: r.hidden, loading: false }); storeActive(id);
    } catch (e) { if (at !== epoch.current) return; const m = onError(e); storeActive(null); setChat(EMPTY); if (!quiet) setNotice({ text: m, retry: null }); }
  }, [onError, storeActive]);

  const boot = React.useCallback(async () => {
    try {
      const b = await api<{ user: AiUser; quota: Quota; memoryEnabled: boolean; ready: boolean }>("/bootstrap");
      if (uid.current && uid.current !== b.user.id) reset();
      const first = uid.current !== b.user.id;
      uid.current = b.user.id; setUser(b.user); setQuota(b.quota); setMemoryEnabled(b.memoryEnabled); setReady(b.ready);
      if (first && !new URLSearchParams(location.search).get("c")) {
        let saved: string | null = null; try { saved = sessionStorage.getItem("creative-ai-active"); } catch { /* abaikan */ }
        if (saved?.startsWith(b.user.id + ":")) void openConversation(saved.slice(b.user.id.length + 1), true);
      }
    } catch (e) { if (e instanceof ApiError && e.code === "network") return; reset(); }
  }, [openConversation, reset]);
  const enabled = launcherVisible(pathname, params.get("mode")) || inWorkspace;
  React.useEffect(() => { if (enabled && !uid.current) void boot(); }, [enabled, boot]);
  // Akun bisa berganti di tab lain: periksa ulang identitas saat tab kembali aktif.
  React.useEffect(() => {
    // Dibatasi 10 menit: tiap bootstrap memicu beberapa query database.
    let checked = Date.now();
    const check = () => { if (document.visibilityState === "visible" && uid.current && !running.current && Date.now() - checked > 600_000) { checked = Date.now(); void boot(); } };
    const logout = (e: Event) => { const f = e.target as HTMLFormElement; if (f?.action?.endsWith("/auth/logout")) { if (running.current) void fetch(`${API}/stop`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId: running.current }) }); reset(); } };
    document.addEventListener("visibilitychange", check); document.addEventListener("submit", logout, true);
    return () => { document.removeEventListener("visibilitychange", check); document.removeEventListener("submit", logout, true); };
  }, [boot, reset]);
  React.useEffect(() => () => { abort.current?.abort(); }, []);

  const active = !!user && (open || inWorkspace);
  React.useEffect(() => {
    if (!active) return;
    const c = new AbortController();
    api<{ context: PageContext }>(`/context?path=${encodeURIComponent(path)}`, { signal: c.signal }).then((r) => { if (!c.signal.aborted) setContext(r.context); }).catch(() => { /* konteks opsional */ });
    return () => c.abort();
  }, [active, path, user?.id]);

  // Jawaban yang masih diproses server saat halaman dimuat ulang: pantau sampai selesai.
  const waiting = !busy && chat.id !== null && chat.messages.at(-1)?.status === "streaming";
  React.useEffect(() => {
    if (!waiting || !chat.id) return;
    let left = 20; const id = chat.id;
    const t = setInterval(() => { if (left-- <= 0) return clearInterval(t); void openConversation(id, true); }, 3000);
    return () => clearInterval(t);
  }, [waiting, chat.id, openConversation]);

  const send = React.useCallback(async (text: string, opts: { regenerate?: ChatMessage } = {}) => {
    const q = text.trim(), cur = chatRef.current;
    if ((!q && !opts.regenerate) || running.current || !uid.current) return;
    const requestId = crypto.randomUUID(), at = epoch.current, ctl = new AbortController();
    running.current = requestId; abort.current = ctl;
    setNotice(null); setBusy({ requestId, label: "Memproses", stopping: false });
    const base = opts.regenerate ? cur.messages.filter((m) => m.id !== opts.regenerate!.id) : cur.messages;
    const tempUser = `u-${requestId}`, tempAi = `a-${requestId}`, now = new Date().toISOString();
    const blank = { blocks: [], suggestions: [], sources: [], context: null, createdAt: now };
    const userMsg: ChatMessage[] = opts.regenerate ? [] : [{ ...blank, id: tempUser, role: "user", content: q, status: "complete" }];
    setChat((c) => ({ ...c, messages: [...base, ...userMsg, { ...blank, id: tempAi, role: "assistant", content: "", status: "streaming" }] }));
    if (!opts.regenerate) setDraft("");
    let aiId = tempAi, pending = "", timer: ReturnType<typeof setTimeout> | null = null, settled = false;
    const alive = () => at === epoch.current;
    const patch = (f: (m: ChatMessage) => ChatMessage) => { const target = aiId; setChat((c) => ({ ...c, messages: c.messages.map((m) => (m.id === target ? f(m) : m)) })); };
    const flush = () => { timer = null; const t = pending; pending = ""; if (t && alive()) patch((m) => ({ ...m, content: m.content + t })); };
    const undo = (message: string, retry: boolean) => { setChat((c) => ({ ...c, messages: opts.regenerate ? cur.messages : base })); if (!opts.regenerate) setDraft((d) => d || q); setNotice({ text: message, retry: retry && !opts.regenerate ? q : null }); };
    const handle = (ev: StreamEvent) => {
      if (ev.type === "status") setBusy((b) => (b ? { ...b, label: ev.label } : b));
      else if (ev.type === "delta") { pending += ev.text; timer ??= setTimeout(flush, 45); }
      else if (ev.type === "meta") {
        const old = aiId; aiId = ev.assistantMessageId;
        setChat((c) => ({ ...c, id: ev.conversationId, title: ev.title ?? c.title, messages: c.messages.map((m) => (m.id === old ? { ...m, id: ev.assistantMessageId, context: ev.context } : m.id === tempUser ? { ...m, id: ev.userMessageId } : m)) }));
        if (ev.conversationId) {
          storeActive(ev.conversationId);
          const item = openItemKey(path), id = ev.conversationId;
          if (item && uid.current) saveItemChats(uid.current, [...itemChats(uid.current).filter(([k]) => k !== item), [item, id]]);
        }
      } else if (ev.type === "done") {
        settled = true; if (timer) clearTimeout(timer); pending = "";
        patch(() => ev.message); setChat((c) => ({ ...c, title: ev.title ?? c.title })); if (ev.quota) setQuota(ev.quota); if (ev.memory) setMemoryToast(ev.memory);
      } else { settled = true; if (timer) clearTimeout(timer); pending = ""; patch((m) => ({ ...m, status: "error", error: ev.message })); if (ev.quota) setQuota(ev.quota); }
    };
    try {
      // Temporary Chat: konteks hanya dikirim dari memori tab ini dan tidak disimpan server.
      const history = cur.temporary ? base.filter((m) => m.content && m.status !== "error").slice(opts.regenerate ? 0 : undefined, opts.regenerate ? -1 : undefined).slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 12000) })) : [];
      const last = [...base].reverse().find((m) => m.role === "user");
      const r = await fetch(`${API}/chat`, { method: "POST", redirect: "manual", signal: ctl.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        requestId, conversationId: cur.temporary ? null : cur.id, message: opts.regenerate ? (cur.temporary ? last?.content ?? "" : "") : q, path, useContext, temporary: cur.temporary, history, regenerate: opts.regenerate && !cur.temporary ? opts.regenerate.id : null }) });
      if (!alive()) return;
      if (r.type === "opaqueredirect" || r.status === 401) { reset(); return; }
      if (!r.ok || !r.body) {
        const b = (await r.json().catch(() => null)) as { error?: string; message?: string; quota?: Quota } | null;
        if (!alive()) return;
        if (b?.quota) setQuota(b.quota);
        undo(b?.message ?? creativeAiMessage("server"), !b?.quota?.blocked); return;
      }
      const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        if (!alive()) { void reader.cancel(); return; }
        buf += dec.decode(value, { stream: true }); let i: number;
        while ((i = buf.indexOf("\n\n")) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 2); if (line.startsWith("data: ")) handle(JSON.parse(line.slice(6)) as StreamEvent); }
      }
      if (!settled && alive()) { flush(); patch((m) => ({ ...m, status: "error", error: creativeAiMessage("server") })); }
    } catch { if (alive() && !settled) { flush(); if (aiId === tempAi) undo("Koneksi terputus. Coba lagi.", true); else patch((m) => ({ ...m, status: ctl.signal.aborted ? "cancelled" : "error", error: ctl.signal.aborted ? null : "Koneksi terputus. Muat ulang percakapan untuk melihat jawaban lengkap." })); } }
    finally { if (running.current === requestId) { running.current = null; abort.current = null; setBusy(null); if (alive() && !cur.temporary) void loadList(false); } }
  }, [loadList, path, reset, storeActive, useContext]);

  const stop = React.useCallback(() => {
    const id = running.current, ctl = abort.current; if (!id) return;
    setBusy((b) => (b ? { ...b, stopping: true } : b));
    void api("/stop", { method: "POST", body: JSON.stringify({ requestId: id }) }).catch(() => undefined);
    setTimeout(() => { if (running.current === id) ctl?.abort(); }, 7000);
  }, []);
  const newChat = React.useCallback((temporary = false) => { if (running.current) return; epoch.current++; setChat({ ...EMPTY, temporary }); setNotice(null); setMemoryToast(null); storeActive(null); }, [storeActive]);

  // Membuka naskah/QC lain = percakapan ikut pindah: lanjutkan percakapan item itu, atau mulai baru bila belum ada.
  // Hanya sekali per item, jadi riwayat yang dipilih sendiri tidak ditimpa. Percakapan lama tetap ada di Riwayat.
  const synced = React.useRef<string | null>(null);
  const item = openItemKey(path);
  React.useEffect(() => {
    if (!user || !open || inWorkspace || busy || !item) return;
    const key = `${user.id}:${item}`;
    if (synced.current === key) return;
    synced.current = key;
    const id = itemChats(user.id).find(([k]) => k === item)?.[1] ?? null;
    if (id && id === chatRef.current.id) return;
    if (id) void openConversation(id); else newChat();
  }, [user, open, inWorkspace, busy, item, openConversation, newChat]);

  const patchItem = React.useCallback(async (id: string, body: { title?: string; archived?: boolean }) => {
    try {
      const { conversation: c } = await api<{ conversation: ConversationItem }>(`/conversations/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      setChat((x) => (x.id === id ? { ...x, title: c.title, archived: !!c.archived_at } : x));
      await Promise.all([loadList(false), loadList(true)]); return null;
    } catch (e) { return onError(e); }
  }, [loadList, onError]);
  const remove = React.useCallback(async (id: string, memories: boolean) => {
    try { await api(`/conversations/${id}${memories ? "?memories=1" : ""}`, { method: "DELETE" }); if (uid.current) saveItemChats(uid.current, itemChats(uid.current).filter(([, c]) => c !== id)); if (chatRef.current.id === id) newChat(); await Promise.all([loadList(false), loadList(true)]); return null; } catch (e) { return onError(e); }
  }, [loadList, newChat, onError]);

  return { user, ready, quota, memoryEnabled, setMemoryEnabled, open, setOpen, chat, draft, setDraft, busy, notice, setNotice, memoryToast, setMemoryToast, context, useContext, setUseContext, lists, loadList, openConversation, send, stop, newChat, patchItem, remove, memoryOpen, setMemoryOpen, inWorkspace, setSearch, launcher: launcherVisible(pathname, params.get("mode")), onError };
}
export type CreativeAi = ReturnType<typeof useCreativeAiState>;
const Ctx = React.createContext<CreativeAi | null>(null);
export function useCreativeAi() { const v = React.useContext(Ctx); if (!v) throw new Error("useCreativeAi harus di dalam CreativeAiProvider"); return v; }
/** Satu state percakapan untuk Quick Chat dan layar penuh. Dipasang di layout dashboard sehingga bertahan saat pindah halaman. */
export function CreativeAiProvider({ children }: { children: React.ReactNode }) {
  const value = useCreativeAiState();
  return <Ctx.Provider value={value}><React.Suspense fallback={null}><SearchBridge onChange={value.setSearch} /></React.Suspense>{children}</Ctx.Provider>;
}
/** useSearchParams dipisah dalam Suspense agar halaman statis tidak ikut berubah cara rendernya. */
function SearchBridge({ onChange }: { onChange: (s: string) => void }) {
  const s = useSearchParams().toString();
  React.useEffect(() => { onChange(s); }, [s, onChange]);
  return null;
}
