"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Copy, Ghost, MapPin, RefreshCw, Square, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SmoothAreaChart } from "@/components/spv3/charts";
import { cn } from "@/lib/utils";
import { safeHref, plainText } from "@/lib/creative-ai/markdown";
import { creativeAiMessage, type ChatMessage, type Quota } from "@/lib/creative-ai/types";
import { CreativeAILogo } from "./logo";
import { Markdown } from "./markdown";
import { useCreativeAi } from "./provider";

const iconBtn = "s3-focus grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--s3-muted)] hover:bg-[var(--s3-soft)] hover:text-[var(--s3-text)] disabled:cursor-default disabled:opacity-40";

/** Lingkaran sisa jatah token hari ini; klik untuk melihat kurva pemakaian 7 hari. */
export function QuotaRing({ quota }: { quota: Quota | null }) {
  if (!quota) return null;
  const left = quota.remaining_pct, r = 11, len = 2 * Math.PI * r;
  const color = left <= 0 ? "var(--s3-bad)" : left <= 30 ? "#e0a800" : "var(--s3-brand)";
  return <Popover><PopoverTrigger asChild><button type="button" aria-label={`Sisa jatah hari ini ${left}%. Lihat kurva pemakaian`} title="Sisa jatah hari ini" className="s3-focus flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-1.5 text-[12.5px] font-semibold hover:bg-[var(--s3-soft)]">
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden className="-rotate-90"><circle cx="14" cy="14" r={r} fill="none" stroke={left <= 0 ? color : "var(--s3-track)"} strokeWidth="3.5" />{left > 0 && <circle cx="14" cy="14" r={r} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(left / 100) * len} ${len}`} className="transition-[stroke-dasharray] duration-300" />}</svg><span className="s3-tnum">{left}%</span></button></PopoverTrigger>
    <PopoverContent align="end" side="top" className="w-[min(300px,calc(100vw-2rem))] p-3.5">
      <p className="text-[14px] font-semibold">Sisa jatah hari ini {left}%</p><p className="mb-3 text-[12.5px] text-[var(--s3-muted)]">Kembali penuh pukul 00.00 WIB</p>
      <p className="mb-1 text-[12px] font-medium">Pemakaian 7 hari (% jatah)</p>
      <SmoothAreaChart data={quota.history.map((h) => ({ x: dayLabel(h.day), y: h.pct }))} xKey="x" yKey="y" label="Terpakai" height={120} yMax={100} valueFormatter={(v) => `${v}%`} ariaLabel={`Kurva pemakaian jatah: ${quota.history.map((h) => `${dayLabel(h.day)} ${h.pct}%`).join(", ")}`} />
    </PopoverContent></Popover>;
}
const dayLabel = (d: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d.slice(0, 10) + "T00:00:00Z"));

function Bubble({ m, last }: { m: ChatMessage; last: boolean }) {
  const ai = useCreativeAi();
  const [copied, setCopied] = React.useState(false);
  if (m.role === "user") return <div className="cai-msg flex justify-end"><div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[18px] rounded-br-md bg-[var(--s3-soft)] px-3.5 py-2.5 text-[14px] leading-relaxed">{m.content}</div></div>;
  const live = m.status === "streaming", failed = m.status === "error";
  const copy = async () => { try { await navigator.clipboard.writeText(plainText(m.content)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* izin clipboard ditolak */ } };
  return <article className="cai-msg flex min-w-0 gap-2.5" aria-busy={live}>
    <CreativeAILogo variant="icon" size={26} typing={live} className="mt-0.5 shrink-0" />
    <div className="min-w-0 flex-1 space-y-2.5">
      {m.content && <Markdown source={m.content} blocks={m.blocks} />}
      {live && !m.content && <p role="status" className="py-0.5 text-[13.5px] text-[var(--s3-muted)]">{ai.busy?.stopping ? "Menghentikan" : ai.busy?.label ?? "Memproses"}…</p>}
      {m.status === "cancelled" && <p className="text-[12.5px] text-[var(--s3-muted)]">Jawaban dihentikan.</p>}
      {failed && <p role="alert" className="text-[13px] text-[var(--s3-bad)]">{m.error ?? creativeAiMessage("server")}</p>}
      {m.sources.length > 0 && !live && <p className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[var(--s3-muted)]"><span>Sumber:</span>{m.sources.map((s, i) => { const href = s.href && safeHref(s.href); const t = `${s.label}${s.period ? ` (${s.period})` : ""}`; return href ? <Link key={i} href={href} prefetch={false} className="s3-focus rounded text-[var(--s3-action-text)] underline-offset-2 hover:underline">{t}</Link> : <span key={i}>{t}</span>; })}</p>}
      {!live && <div className="-ml-2 flex items-center">
        {m.content && <button type="button" className={iconBtn} onClick={copy} aria-label={copied ? "Tersalin" : "Salin jawaban"} title={copied ? "Tersalin" : "Salin"}>{copied ? <Check className="size-4" /> : <Copy className="size-4" />}</button>}
        {last && <button type="button" className={cn(iconBtn, failed && "w-auto grid-flow-col gap-1.5 px-2.5 text-[13px] font-medium text-[var(--s3-text)]")} disabled={!!ai.busy || !!ai.quota?.blocked} onClick={() => void ai.send("", { regenerate: m })} aria-label={failed ? "Coba lagi" : "Buat ulang jawaban"} title={failed ? "Coba lagi" : "Buat ulang (memakai jatah)"}><RefreshCw className="size-4" />{failed && "Coba lagi"}</button>}
      </div>}
      {last && !live && m.suggestions.length > 0 && <div className="flex flex-col items-start gap-1.5">{m.suggestions.map((s) => <Prompt key={s} text={s} />)}</div>}
    </div>
  </article>;
}

function Prompt({ text }: { text: string }) {
  const ai = useCreativeAi();
  return <button type="button" disabled={!!ai.busy || !!ai.quota?.blocked || !ai.ready} onClick={() => void ai.send(text)} className="s3-focus min-h-10 max-w-full cursor-pointer rounded-xl border border-[var(--s3-border)] px-3 py-2 text-left text-[13.5px] leading-snug transition-colors hover:border-[var(--s3-brand-border)] hover:bg-[var(--s3-soft)] disabled:cursor-default disabled:opacity-50">{text}</button>;
}

/** Isi percakapan + composer; dipakai bersama Quick Chat dan layar penuh. */
export function ChatView({ wide = false, autoFocus = false }: { wide?: boolean; autoFocus?: boolean }) {
  const ai = useCreativeAi(), { chat, quota, context } = ai;
  const scroll = React.useRef<HTMLDivElement>(null), input = React.useRef<HTMLTextAreaElement>(null), stick = React.useRef(true);
  const [away, setAway] = React.useState(false);
  const toBottom = React.useCallback(() => { const el = scroll.current; if (el) { el.scrollTop = el.scrollHeight; stick.current = true; setAway(false); } }, []);
  // Ikuti jawaban hanya bila user memang sedang di bawah; membaca pesan lama tidak diganggu.
  React.useLayoutEffect(() => { if (stick.current) toBottom(); }, [chat.messages, toBottom]);
  React.useEffect(() => { stick.current = true; toBottom(); }, [chat.id, toBottom]);
  React.useEffect(() => { if (autoFocus && window.matchMedia("(min-width: 768px)").matches) input.current?.focus(); }, [autoFocus, chat.id]);
  React.useLayoutEffect(() => { const el = input.current; if (!el) return; el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 168)}px`; }, [ai.draft]);

  const blocked = quota?.blocked ?? null, off = !ai.ready || !!blocked, empty = !chat.messages.length && !chat.loading;
  const submit = () => { if (off || ai.busy) return; stick.current = true; void ai.send(ai.draft); };
  const col = wide ? "mx-auto w-full max-w-[760px]" : "w-full";
  return <div className="cai flex min-h-0 flex-1 flex-col">
    <div className="relative min-h-0 flex-1">
      <div ref={scroll} className="cai-scroll h-full px-4 py-4" onScroll={(e) => { const el = e.currentTarget, near = el.scrollHeight - el.scrollTop - el.clientHeight < 56; stick.current = near; setAway(!near); }}>
        <div className={cn(col, "min-w-0 space-y-5", empty && wide && "flex min-h-full flex-col justify-center")} aria-live="polite" aria-relevant="additions">
          {chat.loading && <p role="status" className="text-[13.5px] text-[var(--s3-muted)]">Memuat percakapan…</p>}
          {empty && <div className={cn("space-y-4", wide && "pb-10")}>
            <div className={cn("flex items-center gap-3", wide && "md:gap-4")}><CreativeAILogo size={wide ? 52 : 40} className="shrink-0" /><p className={cn("font-semibold leading-snug tracking-[-0.01em]", wide ? "text-[20px]" : "text-[16px]")}>Halo, {ai.user?.name}! Ada yang bisa Creative AI bantu hari ini?</p></div>
            {chat.temporary && <p className="text-[13px] leading-relaxed text-[var(--s3-muted)]">Temporary Chat tidak masuk riwayat, tidak memakai memory, dan hilang saat halaman dimuat ulang. Jumlah pemakaian tetap dicatat, dan OpenAI dapat menyimpan log teknis sesuai kebijakannya.</p>}
            {!off && <div className={cn("flex flex-col items-start gap-2", wide && "sm:grid sm:grid-cols-2 sm:items-stretch")}>{(context?.prompts ?? []).map((p) => <Prompt key={p} text={p} />)}</div>}
          </div>}
          {chat.hidden > 0 && <p className="rounded-xl border border-[var(--s3-border)] px-3 py-2 text-[12.5px] text-[var(--s3-muted)]">{chat.hidden} jawaban disembunyikan karena akses datamu sudah berubah.</p>}
          {chat.messages.map((m, i) => <Bubble key={m.id} m={m} last={i === chat.messages.length - 1} />)}
        </div>
      </div>
      {away && !empty && <button type="button" onClick={toBottom} aria-label="Ke pesan terbaru" className="s3-focus absolute bottom-3 left-1/2 grid size-9 -translate-x-1/2 cursor-pointer place-items-center rounded-full border border-[var(--s3-border)] bg-[var(--s3-card)] text-[var(--s3-text)] shadow-md"><ArrowDown className="size-4" /></button>}
    </div>
    <div className="shrink-0 px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-1">
      <div className={cn(col, "space-y-2")}>
        {ai.memoryToast && <div role="status" className="flex items-start gap-2 text-[12.5px] text-[var(--s3-muted)]"><span className="min-w-0 flex-1">Memory diperbarui: “{ai.memoryToast}”</span><button type="button" className="s3-focus shrink-0 cursor-pointer rounded font-medium text-[var(--s3-action-text)]" onClick={() => ai.setMemoryOpen(true)}>Kelola</button><button type="button" aria-label="Tutup" className="s3-focus shrink-0 cursor-pointer rounded" onClick={() => ai.setMemoryToast(null)}><X className="size-4" /></button></div>}
        {off ? <p role="status" className="rounded-xl border border-[var(--s3-border)] px-3 py-2 text-[13px] leading-relaxed">{creativeAiMessage(blocked ?? "not_configured")}</p>
          : ai.notice && <div role="alert" className="flex items-start gap-3 rounded-xl bg-[var(--s3-bad-soft)] px-3 py-2 text-[13px] text-[var(--s3-bad)]"><span className="min-w-0 flex-1">{ai.notice.text}</span>{ai.notice.retry && <button type="button" className="s3-focus shrink-0 cursor-pointer rounded font-semibold underline underline-offset-2" onClick={() => { const q = ai.notice!.retry!; ai.setDraft(""); void ai.send(q); }}>Coba lagi</button>}</div>}
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="cai-composer rounded-[18px] border border-[var(--s3-line)] bg-[var(--s3-card)]">
          <label htmlFor={wide ? "cai-full" : "cai-quick"} className="sr-only">Tulis pertanyaan</label>
          <textarea ref={input} id={wide ? "cai-full" : "cai-quick"} rows={1} value={ai.draft} disabled={off} maxLength={4000} placeholder={off ? "Creative AI belum bisa dipakai" : "Tanya Creative AI"} onChange={(e) => ai.setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
            className="cai-input cai-scroll block max-h-[168px] w-full resize-none bg-transparent px-3.5 pb-1 pt-3 text-[16px] leading-6 outline-none placeholder:text-[var(--s3-muted)] disabled:opacity-60 md:text-[14px]" />
          <div className="flex items-center gap-2 px-2 pb-2">
            {context && <button type="button" aria-pressed={ai.useContext} onClick={() => ai.setUseContext(!ai.useContext)} title={ai.useContext ? `Memakai konteks: ${context.label}. Klik untuk melepas.` : "Klik untuk memakai konteks halaman"}
              className={cn("s3-focus flex h-8 min-w-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px]", ai.useContext ? "bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "text-[var(--s3-muted)] line-through hover:bg-[var(--s3-soft)]")}><MapPin className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{context.label}</span></button>}
            {chat.temporary && <span className="flex h-8 shrink-0 items-center gap-1 text-[12px] text-[var(--s3-muted)]"><Ghost className="size-3.5" aria-hidden />Temporary</span>}
            <span className="flex-1" />
            <QuotaRing quota={quota} />
            {ai.busy ? <button type="button" onClick={ai.stop} disabled={ai.busy.stopping} aria-label="Hentikan jawaban" title="Hentikan" className="s3-focus grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--s3-text)] text-[var(--s3-card)] disabled:opacity-50"><Square className="size-3.5 fill-current" /></button>
              : <button type="submit" disabled={off || !ai.draft.trim()} aria-label="Kirim" title="Kirim (Enter)" className="s3-focus grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--s3-action)] text-[var(--s3-on-action)] hover:bg-[var(--s3-action-hover)] disabled:cursor-default disabled:opacity-40"><ArrowUp className="size-[18px]" strokeWidth={2.4} /></button>}
          </div>
        </form>
      </div>
    </div>
  </div>;
}
export { iconBtn };
