"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import {
  ChevronLeft, Trash2, Check, Loader2, LayoutGrid, Shapes, CalendarClock, User, Tag, FileText, Clapperboard, ImageIcon,
  Megaphone, Link2, Sparkles, Users, BookMarked, FolderOpen, CheckSquare,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import {
  CONTENT_LABEL, FORMAT_LABEL, PLATFORM_LABEL, PRODUCTION_LABEL, SCRIPT_LABEL, THUMB_LABEL,
  type ContentItem, type ContentStatus, type Format, type Person, type Platform, type ProductionStatus, type ScriptStatus, type ThumbnailStatus,
} from "@/lib/content";
import { Avatar } from "@/components/avatar";
import { uploadImage } from "@/lib/upload";

const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="h-40 rounded-xl bg-sunken animate-pulse" />,
});

const ghost = "h-8 rounded-lg px-2 bg-transparent border border-transparent text-sm outline-none hover:bg-sunken focus:bg-surface focus:border-kobalt/50 disabled:hover:bg-transparent";
const pillSel = "appearance-none h-7 px-2.5 rounded-full text-[13px] font-semibold cursor-pointer outline-none disabled:cursor-default";

function Prop({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)] items-center gap-2 min-h-9">
      <div className="flex items-center gap-2 text-[13px] text-muted"><Icon className="size-[15px]" strokeWidth={1.75} />{label}</div>
      <div className="min-w-0 flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

function Select<T extends string>({ value, options, labels, empty, onChange, disabled, tone }: {
  value: T | null; options: T[]; labels: Record<T, string>; empty?: string; onChange: (v: T | null) => void; disabled?: boolean; tone: (v: T | null) => string;
}) {
  return (
    <select value={value ?? ""} disabled={disabled} onChange={(e) => onChange((e.target.value || null) as T | null)} className={clsx(pillSel, tone(value))}>
      {empty !== undefined && <option value="">{empty}</option>}
      {options.map((o) => <option key={o} value={o}>{labels[o]}</option>)}
    </select>
  );
}

const neutral = "bg-sunken text-muted";
const blue = "bg-kobalt-soft text-kobalt";
const toWibInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}`;
};

export function ContentPage({ me, initial, people, pillars, linkedTodos, canDelete, isNew }: {
  me: Profile; initial: ContentItem; people: Person[]; pillars: string[];
  linkedTodos: { id: string; user_id: string; title: string; done: boolean; date: string }[];
  today: string; canDelete: boolean; isNew: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [title, setTitle] = useState(isNew && initial.title === "Tanpa judul" ? "" : initial.title);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [err, setErr] = useState("");
  const [linkPrompt, setLinkPrompt] = useState(false);
  const [editDate, setEditDate] = useState(false);
  const [link, setLink] = useState(initial.post_url ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<unknown[] | null>(null);
  const who = (id: string | null) => people.find((p) => p.id === id);

  const save = useCallback(async (changes: Partial<ContentItem>) => {
    setSaving("saving"); setErr("");
    const { data, error } = await supabase.from("content_items").update(changes).eq("id", c.id).select("*").single<ContentItem>();
    if (error) {
      setSaving("error");
      setErr(error.message.includes("published_needs_link") ? "Isi link postingan dulu sebelum status Published." : "Gagal menyimpan.");
      return false;
    }
    setC((cur) => ({ ...data, content: "content" in changes ? (changes.content as unknown[]) : cur.content }));
    setSaving("saved");
    if ("script_status" in changes || "pic_id" in changes) router.refresh();
    return true;
  }, [supabase, c.id, router]);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (pending.current) { const b = pending.current; pending.current = null; void save({ content: b }); }
  }, [save]);
  useEffect(() => {
    const leave = () => flush();
    window.addEventListener("beforeunload", leave);
    return () => { window.removeEventListener("beforeunload", leave); flush(); };
  }, [flush]);

  function setStatus(v: ContentStatus | null) {
    if (v === "published" && !c.post_url) { setLinkPrompt(true); return; }
    void save({ content_status: v });
  }

  async function remove() {
    if (!confirm("Hapus konten ini?")) return;
    await supabase.from("content_items").delete().eq("id", c.id);
    router.push(`/kalender?p=${c.platform}`);
  }

  async function onThumb(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    try { const url = await uploadImage(f, me.id, `konten-${c.id}`); await save({ thumbnail_url: url }); }
    catch (x) { setErr((x as Error).message); }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-8">
        <Link href={`/kalender?p=${c.platform}`} className="btn-ghost -ml-2 px-2"><ChevronLeft className="size-4" />Kalender {PLATFORM_LABEL[c.platform]}</Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted inline-flex items-center gap-1.5">
            {saving === "saving" && <><Loader2 className="size-3.5 animate-spin" />Menyimpan</>}
            {saving === "saved" && <><Check className="size-3.5 text-hijau" />Tersimpan</>}
          </span>
          {canDelete && <button className="btn-ghost px-2 hover:text-merah" onClick={remove} aria-label="Hapus konten" title="Hapus konten"><Trash2 className="size-4" /></button>}
        </div>
      </div>

      <textarea value={title} rows={1} autoFocus={isNew} placeholder="Judul konten"
        onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
        onBlur={() => (title.trim() || "Tanpa judul") !== c.title && save({ title: title.trim() || "Tanpa judul" })}
        className="w-full resize-none bg-transparent outline-none text-[34px] leading-tight font-extrabold tracking-tight placeholder:text-[var(--muted)]/50 field-sizing-content" />

      {err && <p className="mt-2 text-sm text-merah">{err}</p>}

      <div className="mt-4 pb-4 border-b border-line">
        <Prop icon={LayoutGrid} label="Platform">
          <Select<Platform> value={c.platform} options={["instagram", "tiktok", "ig_story", "youtube"]} labels={PLATFORM_LABEL} onChange={(v) => v && save({ platform: v })} tone={() => blue} />
        </Prop>
        <Prop icon={Shapes} label="Format">
          <Select<Format> value={c.format} options={["grafis", "carousel", "reels_video", "story"]} labels={FORMAT_LABEL} empty="Pilih format" onChange={(v) => save({ format: v })} tone={(v) => (v ? blue : neutral)} />
        </Prop>
        <Prop icon={CalendarClock} label="Publish">
          {c.publish_at || editDate ? (
            <>
              <input type="datetime-local" autoFocus={editDate && !c.publish_at} className={clsx(ghost, "w-auto")} value={toWibInput(c.publish_at)}
                onChange={(e) => save({ publish_at: e.target.value ? `${e.target.value}:00+07:00` : null })} />
              <span className="text-xs text-muted">WIB</span>
            </>
          ) : (
            <button className={clsx(ghost, "text-muted cursor-pointer")} onClick={() => setEditDate(true)}>Atur jadwal</button>
          )}
        </Prop>
        <Prop icon={User} label="PIC Eksekutor">
          {who(c.pic_id) && <Avatar name={who(c.pic_id)!.nickname} url={who(c.pic_id)!.avatar_url} size={22} />}
          <select value={c.pic_id ?? ""} onChange={(e) => save({ pic_id: e.target.value || null })} className={clsx(ghost, "appearance-none cursor-pointer font-semibold", !c.pic_id && "text-muted font-normal")}>
            <option value="">Pilih PIC</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.nickname} ({p.job_title})</option>)}
          </select>
        </Prop>
        <Prop icon={Tag} label="Pillar">
          <input list="pillars" defaultValue={c.pillar ?? ""} placeholder="Pilih atau ketik tema" className={clsx(ghost, "w-56")}
            onBlur={(e) => (e.target.value.trim() || null) !== c.pillar && save({ pillar: e.target.value.trim() || null })} />
          <datalist id="pillars">{pillars.map((p) => <option key={p} value={p} />)}</datalist>
        </Prop>
        <Prop icon={FileText} label="Status naskah">
          <Select<ScriptStatus> value={c.script_status} options={["draft", "revisi", "naskah_acc"]} labels={SCRIPT_LABEL} onChange={(v) => v && save({ script_status: v })}
            tone={(v) => (v === "naskah_acc" ? "bg-kobalt text-white dark:text-black" : v === "revisi" ? "bg-kunyit-soft text-[#8a5c00] dark:text-kunyit" : neutral)} />
          {c.script_status !== "naskah_acc" && c.pic_id && <span className="text-xs text-muted">Saat Naskah ACC, to-do produksi otomatis dibuat untuk {who(c.pic_id)?.nickname}.</span>}
          {c.script_status === "naskah_acc" && !c.pic_id && <span className="text-xs text-[#9a6a00] dark:text-kunyit">Pilih PIC supaya to-do produksi dibuat.</span>}
        </Prop>
        <Prop icon={Clapperboard} label="Status produksi">
          <Select<ProductionStatus> value={c.production_status} options={["take", "editing", "revisi", "retake", "drive"]} labels={PRODUCTION_LABEL} empty="Belum" onChange={(v) => save({ production_status: v })}
            tone={(v) => (v === "drive" ? "bg-hijau-soft text-hijau" : v === "revisi" || v === "retake" ? "bg-kunyit-soft text-[#8a5c00] dark:text-kunyit" : v ? blue : neutral)} />
        </Prop>
        <Prop icon={ImageIcon} label="Status thumbnail">
          <Select<ThumbnailStatus> value={c.thumbnail_status} options={["editing", "ready"]} labels={THUMB_LABEL} empty="Belum" onChange={(v) => save({ thumbnail_status: v })}
            tone={(v) => (v === "ready" ? "bg-hijau-soft text-hijau" : v ? blue : neutral)} />
        </Prop>
        <Prop icon={Megaphone} label="Status konten">
          <Select<ContentStatus> value={c.content_status} options={["konten_acc", "scheduled", "published", "takedown"]} labels={CONTENT_LABEL} empty="Belum" onChange={setStatus}
            tone={(v) => (v === "published" ? "bg-hijau text-white dark:text-black" : v === "takedown" ? "bg-merah text-white dark:text-black" : v === "scheduled" ? "bg-kobalt text-white dark:text-black" : v ? blue : neutral)} />
        </Prop>
        <Prop icon={Link2} label="Link postingan">
          <input type="url" value={link} placeholder={c.content_status === "published" ? "Wajib diisi" : "https://instagram.com/p/…"} className={clsx(ghost, "flex-1 min-w-48")}
            onChange={(e) => setLink(e.target.value)} onBlur={() => link.trim() !== (c.post_url ?? "") && save({ post_url: link.trim() || null })} />
          {c.post_url && <a href={c.post_url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-kobalt">Buka</a>}
        </Prop>
        <Prop icon={Sparkles} label="Ide baru / Trend">
          <input type="checkbox" checked={c.is_idea} onChange={(e) => save({ is_idea: e.target.checked })} className="size-4 accent-[var(--color-kobalt)]" />
        </Prop>
        <Prop icon={Users} label="Talent">
          <input defaultValue={c.talent} placeholder="Kosong" className={clsx(ghost, "flex-1")} onBlur={(e) => e.target.value !== c.talent && save({ talent: e.target.value })} />
        </Prop>
        <Prop icon={BookMarked} label="Referensi">
          <input defaultValue={c.reference} placeholder="Link atau catatan" className={clsx(ghost, "flex-1")} onBlur={(e) => e.target.value !== c.reference && save({ reference: e.target.value })} />
        </Prop>
        <Prop icon={FolderOpen} label="Aset">
          <input defaultValue={c.assets} placeholder="Link Drive" className={clsx(ghost, "flex-1")} onBlur={(e) => e.target.value !== c.assets && save({ assets: e.target.value })} />
        </Prop>
        <Prop icon={ImageIcon} label="Thumbnail">
          {c.thumbnail_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={c.thumbnail_url} alt="Thumbnail" className="h-20 rounded-lg border border-line" />
            : null}
          <label className="btn-ghost h-8 px-2 text-[13px] cursor-pointer">{c.thumbnail_url ? "Ganti" : "Unggah gambar"}<input type="file" accept="image/*" className="hidden" onChange={onThumb} /></label>
        </Prop>
        {linkedTodos.length > 0 && (
          <Prop icon={CheckSquare} label="To-do produksi">
            {linkedTodos.map((t) => (
              <span key={t.id} className={clsx("chip", t.done && "!bg-hijau-soft !text-hijau !border-transparent")}>
                {who(t.user_id)?.nickname ?? "PIC"}: {t.done ? "selesai" : "dikerjakan"}
              </span>
            ))}
          </Prop>
        )}
      </div>

      <div className="mt-5 min-h-[50vh]">
        <BlockEditor initial={initial.content ?? []} userId={me.id} folder={`konten-${c.id}`}
          onChange={(b) => { pending.current = b; setSaving("saving"); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(flush, 900); }} />
      </div>

      {linkPrompt && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setLinkPrompt(false)} />
          <form className="relative card w-full max-w-md p-5 space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            if (!link.trim()) return;
            if (await save({ post_url: link.trim(), content_status: "published" })) setLinkPrompt(false);
          }}>
            <h2 className="font-bold">Link postingan wajib diisi</h2>
            <p className="text-sm text-muted">Link dipakai untuk menarik performa konten (views, like, komentar) secara otomatis.</p>
            <input type="url" required autoFocus className="input" placeholder="https://instagram.com/p/…" value={link} onChange={(e) => setLink(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setLinkPrompt(false)}>Batal</button>
              <button className="btn-primary">Tandai Published</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
