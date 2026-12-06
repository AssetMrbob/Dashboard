"use client";
import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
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
  CONTENT_LABEL, FORMAT_LABEL, PLATFORM_LABEL, PRODUCTION_LABEL, SCRIPT_LABEL, THUMB_LABEL, isHttpUrl, looksLikeLink, cekLinkPostingan,
  type ContentItem, type ContentStatus, type Format, type Person, type Platform, type ProductionStatus, type ScriptStatus, type ThumbnailStatus,
} from "@/lib/content";
import { Avatar } from "@/components/avatar";
import { removeKontenRef, uploadKonten } from "@/lib/upload";
import { StorageImage } from "@/components/storage-image";
import { pesanError } from "@/lib/errors";
import { useLeaveGuard, useVersionedSave } from "@/lib/use-autosave";
import { Prop as BaseProp } from "@/components/prop-row";
import { Dialog } from "@/components/dialog";
import { StatusMessage } from "@/components/status-message";
import { ConflictBanner } from "@/components/conflict-banner";
import { CustomDropdown } from "@/components/custom-dropdown";

const BlockEditor = dynamic(() => import("@/components/block-editor"), {
  ssr: false,
  loading: () => <div className="h-40 rounded-xl bg-sunken animate-pulse" />,
});

// Semua kolom kecuali isi halaman (isi tidak perlu dikirim balik setiap simpan).
const ITEM_FIELDS = "id,team_id,created_by,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,revision_count,is_idea,publish_at,post_url,talent,reference,assets,thumbnail_url,template,source,created_at,updated_at";

const ghost = "h-8 rounded-lg px-2 bg-transparent border border-transparent text-sm outline-none hover:bg-sunken focus:bg-surface focus:border-kobalt/50 disabled:hover:bg-transparent tap";

function Prop(props: React.ComponentProps<typeof BaseProp>) {
  return <BaseProp className="grid-cols-[130px_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)]" {...props} />;
}

function Select<T extends string>({ value, options, labels, empty, onChange, disabled, tone }: {
  id?: string; value: T | null; options: T[]; labels: Record<T, string>; empty?: string; onChange: (v: T | null) => void; disabled?: boolean; tone: (v: T | null) => string;
}) {
  return (
    <div className="w-auto min-w-[130px] max-w-[200px]">
      <CustomDropdown
        value={value}
        disabled={disabled}
        onChange={(val) => onChange((val || null) as T | null)}
        options={options.map((o) => ({ value: o, label: labels[o] }))}
        placeholder={empty ?? "Pilih..."}
        clearable={empty !== undefined}
        clearLabel={empty ?? "Kosongkan"}
        size="sm"
        triggerClassName={clsx("h-7 rounded-full text-[13px] font-semibold px-2.5", tone(value))}
      />
    </div>
  );
}

const neutral = "bg-sunken text-muted";
const blue = "bg-kobalt-soft text-kobalt";
const warn = "bg-kunyit-soft text-kunyit-text";
const toWibInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t: string) => parts.find((p) => p.type === t)?.value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}`;
};

const LINK_SALAH = "Link harus diawali https:// (atau http://), misalnya https://instagram.com/p/…";

export function ContentPage({ me, initial, people, pillars, linkedTodos, canDelete, isNew }: {
  me: Profile; initial: ContentItem; people: Person[]; pillars: string[];
  linkedTodos: { id: string; user_id: string; title: string; done: boolean; date: string }[];
  canDelete: boolean; isNew: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [title, setTitle] = useState(isNew && initial.title === "Tanpa judul" ? "" : initial.title);
  const [err, setErr] = useState("");
  const [linkPrompt, setLinkPrompt] = useState(false);
  const [linkErr, setLinkErr] = useState("");
  const [editDate, setEditDate] = useState(false);
  const [link, setLink] = useState(initial.post_url ?? "");
  const [deleting, setDeleting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<unknown[] | null>(null);
  const titleRef = useRef(title);
  titleRef.current = title;
  const cRef = useRef(c);
  cRef.current = c;
  const who = (id: string | null) => people.find((p) => p.id === id);

  const { save, state: saving, setState: setSaving, conflict, error, setError, busy } = useVersionedSave<ContentItem>({
    supabase, table: "content_items", id: initial.id, version: initial.updated_at, select: ITEM_FIELDS,
    onSaved: (row, changes) => {
      setC((cur) => ({ ...cur, ...row }));
      if ("script_status" in changes || "pic_id" in changes) router.refresh();
    },
  });

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (pending.current) {
      const b = pending.current;
      pending.current = null;
      void save({ content: b }).then((ok) => { if (!ok && !pending.current) pending.current = b; });
    }
  }, [save]);

  const titleValue = () => titleRef.current.trim() || "Tanpa judul";
  const flushAll = useCallback(() => {
    flush();
    if (titleValue() !== cRef.current.title) void save({ title: titleValue() });
  }, [flush, save]);

  const reload = useLeaveGuard(() => Boolean(pending.current) || busy() || titleValue() !== cRef.current.title, flushAll);

  function setStatus(v: ContentStatus | null) {
    if (v === "published" && (!c.post_url || cekLinkPostingan(c.platform, c.post_url))) { setLinkErr(""); setLinkPrompt(true); return; }
    void save({ content_status: v });
  }

  /** Simpan kolom link: kosong boleh, isi wajib http(s)://. */
  function saveLink(field: "post_url" | "reference" | "assets", raw: string, strict: boolean) {
    const v = raw.trim();
    const current = (c[field] ?? "") as string;
    if (v === current) return;
    if (v && (strict ? !isHttpUrl(v) : looksLikeLink(v) && !isHttpUrl(v))) { setErr(LINK_SALAH); return; }
    // Konten Published: link wajib ada dan harus link postingan asli (untuk data Metricool).
    if (field === "post_url" && c.content_status === "published") {
      const salah = cekLinkPostingan(c.platform, v);
      if (salah) { setErr(salah); return; }
    }
    setErr("");
    void save(field === "post_url" ? { post_url: v || null } : { [field]: v });
  }

  async function remove() {
    if (!confirm("Hapus konten ini?")) return;
    setDeleting(true);
    setErr("");
    const { data, error } = await supabase.from("content_items").delete().eq("id", c.id).select("id");
    if (error || !data?.length) {
      setDeleting(false);
      setErr(error ? `Gagal menghapus. ${pesanError(error)}` : "Konten tidak terhapus. Hanya Dewi dan Bayu yang bisa menghapus.");
      return;
    }
    pending.current = null;
    await removeKontenRef(c.thumbnail_url);
    router.push(`/kalender?p=${c.platform}`);
  }

  async function onThumb(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    try { const old = c.thumbnail_url; const url = await uploadKonten(f, me.id); if (await save({ thumbnail_url: url })) await removeKontenRef(old); }
    catch (x) { setErr(pesanError(x, "thumbnail")); }
  }

  const locked = conflict;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-8">
        <Link href={`/kalender?p=${c.platform}`} className="btn-ghost -ml-2 px-2"><ChevronLeft className="size-4" />Kalender {PLATFORM_LABEL[c.platform]}</Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted inline-flex items-center gap-1.5" role="status" aria-live="polite">
            {saving === "saving" && <><Loader2 className="size-3.5 animate-spin" aria-hidden />Menyimpan</>}
            {saving === "saved" && <><Check className="size-3.5 text-hijau" aria-hidden />Tersimpan</>}
          </span>
          {canDelete && <button className="btn-ghost px-2 hover:text-merah" onClick={remove} disabled={deleting} aria-label="Hapus konten" title="Hapus konten"><Trash2 className="size-4" /></button>}
        </div>
      </div>

      {conflict && <ConflictBanner onReload={reload} />}

      <textarea value={title} rows={1} autoFocus={isNew} placeholder="Judul konten" aria-label="Judul konten" readOnly={locked}
        onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
        onBlur={() => titleValue() !== c.title && save({ title: titleValue() })}
        className="w-full resize-none bg-transparent outline-none text-[34px] leading-tight font-extrabold tracking-tight placeholder:text-muted field-sizing-content" />

      <StatusMessage message={err || error} onClose={() => { setErr(""); setError(""); }} className="mt-2" />

      <div className="mt-4 pb-4 border-b border-line">
        <Prop icon={LayoutGrid} label="Platform">
          {(id) => <Select<Platform> id={id} value={c.platform} options={["instagram", "tiktok", "ig_story", "youtube"]} labels={PLATFORM_LABEL} disabled={locked} onChange={(v) => v && save({ platform: v })} tone={() => blue} />}
        </Prop>
        <Prop icon={Shapes} label="Format">
          {(id) => <Select<Format> id={id} value={c.format} options={["grafis", "carousel", "reels_video", "story"]} labels={FORMAT_LABEL} empty="Pilih format" disabled={locked} onChange={(v) => save({ format: v })} tone={(v) => (v ? blue : neutral)} />}
        </Prop>
        <Prop icon={CalendarClock} label="Publish">
          {(id) => c.publish_at || editDate ? (
            <>
              <input id={id} type="datetime-local" autoFocus={editDate && !c.publish_at} className={clsx(ghost, "w-auto")} value={toWibInput(c.publish_at)} disabled={locked}
                onChange={(e) => save({ publish_at: e.target.value ? `${e.target.value}:00+07:00` : null })} />
              <span className="text-xs text-muted">WIB</span>
            </>
          ) : (
            <button id={id} className={clsx(ghost, "text-muted cursor-pointer")} disabled={locked} onClick={() => setEditDate(true)}>Atur jadwal</button>
          )}
        </Prop>
        <Prop icon={User} label="PIC Eksekutor">
          {() => (
            <div className="flex items-center gap-2">
              {who(c.pic_id) && <Avatar name={who(c.pic_id)!.nickname} url={who(c.pic_id)!.avatar_url} size={22} />}
              <div className="w-52">
                <CustomDropdown
                  value={c.pic_id}
                  disabled={locked}
                  onChange={(val) => save({ pic_id: val || null })}
                  options={people.map((p) => ({
                    value: p.id,
                    label: `${p.nickname} (${p.job_title})`,
                  }))}
                  placeholder="Pilih PIC"
                  clearable
                  clearLabel="Tanpa PIC"
                  size="sm"
                  triggerClassName="h-7 text-xs font-semibold"
                />
              </div>
            </div>
          )}
        </Prop>
        <Prop icon={Tag} label="Pillar">
          {() => (
            <div className="w-56">
              <CustomDropdown
                value={c.pillar}
                disabled={locked}
                onChange={(val) => save({ pillar: val ? val.trim() : null })}
                options={pillars.map((p) => ({ value: p, label: p }))}
                placeholder="Pilih atau ketik tema"
                allowCustom={!locked}
                customLabelPrefix="+ Pakai tema"
                clearable
                clearLabel="Tanpa tema"
                size="sm"
                triggerClassName="h-7 text-xs font-semibold"
              />
            </div>
          )}
        </Prop>
        <Prop icon={FileText} label="Status naskah">
          {(id) => (
            <>
              <Select<ScriptStatus> id={id} value={c.script_status} options={["draft", "revisi", "naskah_acc"]} labels={SCRIPT_LABEL} disabled={locked} onChange={(v) => v && save({ script_status: v })}
                tone={(v) => (v === "naskah_acc" ? "bg-kobalt text-white dark:text-black" : v === "revisi" ? warn : neutral)} />
              {c.script_status !== "naskah_acc" && c.pic_id && <span className="text-xs text-muted">Saat Naskah ACC, to-do produksi otomatis dibuat untuk {who(c.pic_id)?.nickname}.</span>}
              {c.script_status === "naskah_acc" && !c.pic_id && <span className="text-xs text-kunyit-text">Pilih PIC supaya to-do produksi dibuat.</span>}
            </>
          )}
        </Prop>
        <Prop icon={Clapperboard} label="Status produksi">
          {(id) => <Select<ProductionStatus> id={id} value={c.production_status} options={["take", "editing", "revisi", "retake", "drive"]} labels={PRODUCTION_LABEL} empty="Belum" disabled={locked} onChange={(v) => save({ production_status: v })}
            tone={(v) => (v === "drive" ? "bg-hijau-soft text-hijau" : v === "revisi" || v === "retake" ? warn : v ? blue : neutral)} />}
        </Prop>
        <Prop icon={ImageIcon} label="Status thumbnail">
          {(id) => <Select<ThumbnailStatus> id={id} value={c.thumbnail_status} options={["editing", "ready"]} labels={THUMB_LABEL} empty="Belum" disabled={locked} onChange={(v) => save({ thumbnail_status: v })}
            tone={(v) => (v === "ready" ? "bg-hijau-soft text-hijau" : v ? blue : neutral)} />}
        </Prop>
        <Prop icon={Megaphone} label="Status konten">
          {(id) => <Select<ContentStatus> id={id} value={c.content_status} options={["konten_acc", "scheduled", "published", "takedown"]} labels={CONTENT_LABEL} empty="Belum" disabled={locked} onChange={setStatus}
            tone={(v) => (v === "published" ? "bg-hijau text-white dark:text-black" : v === "takedown" ? "bg-merah text-white dark:text-black" : v === "scheduled" ? "bg-kobalt text-white dark:text-black" : v ? blue : neutral)} />}
        </Prop>
        <Prop icon={Link2} label="Link postingan">
          {(id) => (
            <>
              <input id={id} type="url" inputMode="url" value={link} placeholder={c.content_status === "published" ? "Wajib diisi" : "https://instagram.com/p/…"} className={clsx(ghost, "flex-1 min-w-48")} disabled={locked}
                onChange={(e) => setLink(e.target.value)} onBlur={() => saveLink("post_url", link, true)} />
              {c.post_url && isHttpUrl(c.post_url) && <a href={c.post_url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-kobalt tap inline-flex items-center">Buka<span className="sr-only"> link postingan</span></a>}
            </>
          )}
        </Prop>
        <Prop icon={Sparkles} label="Ide baru / Trend">
          {(id) => <input id={id} type="checkbox" checked={c.is_idea} disabled={locked} onChange={(e) => save({ is_idea: e.target.checked })} className="size-4 max-md:size-5 accent-[var(--color-kobalt)]" />}
        </Prop>
        <Prop icon={Users} label="Talent">
          {(id) => <input id={id} defaultValue={c.talent} placeholder="Kosong" className={clsx(ghost, "flex-1")} disabled={locked} onBlur={(e) => e.target.value !== c.talent && save({ talent: e.target.value })} />}
        </Prop>
        <Prop icon={BookMarked} label="Referensi">
          {(id) => <input id={id} defaultValue={c.reference} placeholder="Link atau catatan" className={clsx(ghost, "flex-1")} disabled={locked} onBlur={(e) => saveLink("reference", e.target.value, false)} />}
        </Prop>
        <Prop icon={FolderOpen} label="Aset">
          {(id) => <input id={id} type="url" inputMode="url" defaultValue={c.assets} placeholder="https://drive.google.com/…" className={clsx(ghost, "flex-1")} disabled={locked} onBlur={(e) => saveLink("assets", e.target.value, true)} />}
        </Prop>
        <Prop icon={ImageIcon} label="Thumbnail">
          {c.thumbnail_url
            ? <StorageImage src={c.thumbnail_url} alt="Thumbnail" className="h-20 rounded-lg border border-line" />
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
        <BlockEditor initial={initial.content ?? []} userId={me.id} editable={!conflict}
          onChange={(b) => { pending.current = b; if (conflict) return; setSaving("saving"); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(flush, 900); }} />
      </div>

      <Dialog open={linkPrompt} onClose={() => setLinkPrompt(false)} title="Link postingan wajib diisi"
        description="Link dipakai untuk menarik performa konten (views, like, komentar) secara otomatis.">
        <form className="px-5 pb-5 pt-3 space-y-3" noValidate onSubmit={async (e) => {
          e.preventDefault();
          const v = link.trim();
          const salah = cekLinkPostingan(c.platform, v);
          if (salah) { setLinkErr(salah); return; }
          setLinkErr("");
          if (await save({ post_url: v, content_status: "published" })) setLinkPrompt(false);
          else setLinkErr("Belum tersimpan. Periksa koneksi lalu coba lagi.");
        }}>
          <label htmlFor="link-wajib" className="label">Link postingan</label>
          <input id="link-wajib" type="url" inputMode="url" required data-autofocus className="input" placeholder="https://instagram.com/p/…" value={link}
            aria-invalid={Boolean(linkErr)} aria-describedby="link-wajib-err" onChange={(e) => setLink(e.target.value)} />
          <p id="link-wajib-err" role="status" aria-live="polite" className="text-sm text-merah empty:hidden">{linkErr}</p>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setLinkPrompt(false)}>Batal</button>
            <button className="btn-primary" disabled={saving === "saving"}>{saving === "saving" ? "Menyimpan…" : "Tandai Published"}</button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
