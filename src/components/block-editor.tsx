"use client";
import "@blocknote/mantine/style.css";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { Download, MessageSquare, ListChecks, AtSign } from "lucide-react";
import type { Person } from "@/lib/content";
import { BlockNoteSchema, combineByGroup, defaultBlockSpecs, defaultInlineContentSpecs, filterSuggestionItems, insertOrUpdateBlockForSlashMenu, type PartialBlock } from "@blocknote/core";
import { getMultiColumnSlashMenuItems, locales as multiColumnLocales, multiColumnDropCursor, withMultiColumn } from "@blocknote/xl-multi-column";
import { createReactBlockSpec, createReactInlineContentSpec, useCreateBlockNote, SuggestionMenuController, getDefaultReactSlashMenuItems, FormattingToolbar, FormattingToolbarController, getFormattingToolbarItems, type FormattingToolbarProps } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import { id } from "@/lib/blocknote-id";
import { uploadKonten } from "@/lib/upload";
import { resolveStorageUrl } from "@/lib/storage-url";
import { pesanError } from "@/lib/errors";
import { anchorFromSelection } from "@/lib/comment-range";
import { EditorTaskList, ProjectTaskContext } from "@/components/spv3/editor-task-list";

const URL_RE = /(https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?])/g;
type Inline = { type?: string; text?: string; styles?: Record<string, unknown>; href?: string; content?: unknown };
function linkifyInline(items: unknown): unknown {
  if (!Array.isArray(items)) return items;
  return (items as Inline[]).flatMap((it) => {
    if (it?.type !== "text" || typeof it.text !== "string" || !URL_RE.test(it.text)) { URL_RE.lastIndex = 0; return [it]; }
    URL_RE.lastIndex = 0;
    return it.text.split(URL_RE).map((p, i) => i % 2
      ? { type: "link", href: p, content: [{ type: "text", text: p, styles: it.styles ?? {} }] }
      : { type: "text", text: p, styles: it.styles ?? {} }).filter((x) => x.type === "link" || (x as Inline).text !== "");
  });
}
function linkifyBlocks(blocks: unknown[]): unknown[] {
  return blocks.map((b) => {
    if (!b || typeof b !== "object") return b;
    const block = b as { content?: unknown; children?: unknown[] };
    return { ...block, content: linkifyInline(block.content), ...(Array.isArray(block.children) ? { children: linkifyBlocks(block.children) } : {}) };
  });
}

/** Unduh gambar langsung (bukan buka tab), selalu sebagai PNG/JPG (WebP/AVIF dari unggahan dikonversi ke PNG; GIF tetap).
 *  Gambar dari situs luar tidak bisa diambil karena aturan keamanan (CSP) → dibuka di tab baru. */
async function downloadImage(src: string, name: string) {
  const base = ((name || "gambar").replace(/[\\/:*?"<>|]+/g, "_").trim() || "gambar").replace(/\.(png|jpe?g|webp|gif|avif|heic)$/i, "");
  const save = (href: string, file: string) => { const a = document.createElement("a"); a.href = href; a.download = file; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); };
  try {
    const res = await fetch(src, { mode: "cors" });
    if (!res.ok) throw new Error(String(res.status));
    let blob = await res.blob();
    let ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/gif" ? "gif" : "png";
    if (!["image/png", "image/jpeg", "image/gif"].includes(blob.type)) {
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement("canvas"); canvas.width = bmp.width; canvas.height = bmp.height;
      canvas.getContext("2d")!.drawImage(bmp, 0, 0); bmp.close();
      blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("konversi"))), "image/png"));
      ext = "png";
    }
    const url = URL.createObjectURL(blob);
    save(url, `${base}.${ext}`); setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch { window.open(src, "_blank", "noopener"); }
}

/** Gambar di dalam teks/sel tabel (blok gambar biasa tidak bisa masuk tabel). url = storage://konten/... atau https. */
function InlineImage({ url, name }: { url: string; name: string }) {
  const [src, setSrc] = useState(url.startsWith("storage://") ? "" : url);
  useEffect(() => { let alive = true; if (url.startsWith("storage://")) resolveStorageUrl(url).then((u) => { if (alive) setSrc(u); }, () => {}); return () => { alive = false; }; }, [url]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={name || "Gambar"} className="block-editor-inline-image" draggable={false} /> : <span className="block-editor-inline-image is-loading" aria-label="Memuat gambar" />;
}
const inlineImageSpec = createReactInlineContentSpec(
  { type: "inlineImage", propSchema: { url: { default: "" }, name: { default: "" } }, content: "none" } as const,
  { render: ({ inlineContent }) => <InlineImage url={inlineContent.props.url} name={inlineContent.props.name} /> },
);
/** Skema: blok bawaan + kolom (geser blok ke kiri/kanan blok lain → 2/3 kolom hanya di baris itu) + gambar inline. */
/** Find an existing shared project task block, including nested document columns. */
function findProjectTaskBlock(blocks:readonly unknown[]):string|null{
 for(const item of blocks){
  if(!item||typeof item!=="object")continue;
  const block=item as {id?:unknown;type?:unknown;props?:{scope?:unknown};children?:unknown};
  if(block.type==="taskList"&&block.props?.scope==="project"&&typeof block.id==="string")return block.id;
  if(Array.isArray(block.children)){const found=findProjectTaskBlock(block.children);if(found)return found;}
 }
 return null;
}
const taskListSpec=createReactBlockSpec({type:"taskList",propSchema:{scope:{default:"inline"},tasks:{default:"[]"}},content:"none"} as const,{
 render:({block,editor})=><EditorTaskList blockId={block.id} scope={block.props.scope} raw={block.props.tasks} editable={editor.isEditable} onChange={tasks=>editor.updateBlock(block,{props:{tasks}})}/>,
});
const scriptMentionSpec=createReactInlineContentSpec(
 {type:"scriptMention",propSchema:{userId:{default:""},label:{default:"Anggota"}},content:"none"} as const,
 {render:({inlineContent})=><span className="inline rounded px-1 font-semibold" style={{color:"var(--s3-action-text, #2563eb)",backgroundColor:"var(--s3-soft, #2563eb18)"}}>@{inlineContent.props.label}</span>}
);
const schema = withMultiColumn(BlockNoteSchema.create({ blockSpecs:{...defaultBlockSpecs,taskList:taskListSpec()}, inlineContentSpecs: { ...defaultInlineContentSpecs, inlineImage: inlineImageSpec,scriptMention:scriptMentionSpec } }));

/**
 * Editor blok ala Notion (ketik "/"). Isi disimpan sebagai JSON blok.
 * Dipakai bersama: Target Mingguan (Phase 3) dan Kalender Konten (Phase 4).
 */
export default function BlockEditor({ initial, onChange, editable = true, userId, allowUpload = true, onSelection, onComment, onReady, useSpvTheme = false, taskScope, mentionPeople }: {
  initial: unknown[];
  onChange?: (blocks: unknown[]) => void;
  editable?: boolean;
  /** Pemilik folder upload: bucket `konten` path `<user_id>/<uuid>.<ext>`. */
  userId: string;
  /** Preview tidak boleh mengunggah ke storage produksi. */
  allowUpload?: boolean;
  onSelection?: (anchor: { blockId: string; quote: string; start?: number } | null) => void;
  onComment?: (anchor: { blockId: string; quote: string; start?: number } | null) => void;
  onReady?: (blocks: unknown[]) => void;
  useSpvTheme?: boolean;
  taskScope?:"project"|"inline";
  /** Only authenticated script editors enable insertion. Other readers can render existing mentions. */
  mentionPeople?: Person[];
}) {
  const { resolvedTheme } = useTheme();
  const sharedTasks=useContext(ProjectTaskContext);
  const scope=taskScope??(sharedTasks?"project":"inline");
  const [spvTheme, setSpvTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    if (!useSpvTheme) return;
    const read = () => setSpvTheme(document.documentElement.dataset.spv3 === "dark" ? "dark" : "light");
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-spv3"] });
    return () => observer.disconnect();
  }, [useSpvTheme]);
  // URL yang tertulis sebagai teks biasa (mis. hasil impor Notion) dijadikan link agar bisa diklik & dipratinjau. Teksnya tidak berubah.
  const linked = useMemo(() => initial?.length ? linkifyBlocks(initial) : initial, [initial]);
  const [uploadMsg, setUploadMsg] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hoverImg, setHoverImg] = useState<{ el: HTMLImageElement; top: number; left: number } | null>(null);
  const allowRef = useRef(allowUpload);
  useEffect(() => { allowRef.current = allowUpload; }, [allowUpload]);
  const upload = useCallback(async (file: File) => {
    if (!allowRef.current) { setUploadMsg("Tempel/unggah gambar tidak tersedia di halaman ini."); throw new Error("upload-disabled"); }
    setUploadMsg("Mengunggah gambar…");
    try { const ref = await uploadKonten(file, userId); setUploadMsg(""); return ref; }
    catch (err) { setUploadMsg(pesanError(err, "upload")); throw err; }
  }, [userId]);
  const editor = useCreateBlockNote({
    schema,
    dropCursor: multiColumnDropCursor,
    dictionary: { ...id, multi_column: { slash_menu: {
      two_columns: { ...multiColumnLocales.en.slash_menu.two_columns, title: "2 kolom", subtext: "Dua kolom berdampingan di baris ini", group: "Dasar" },
      three_columns: { ...multiColumnLocales.en.slash_menu.three_columns, title: "3 kolom", subtext: "Tiga kolom berdampingan di baris ini", group: "Dasar" },
    } } } as typeof id,
    initialContent: linked?.length ? (linked as PartialBlock[]) : undefined,
    // Simpan referensi stabil storage://konten/...; ubah ke signed URL saat ditampilkan.
    uploadFile: upload,
    resolveFileUrl: (url: string) => resolveStorageUrl(url).catch(() => ""),
    // Bawaan BlockNote mendahulukan HTML/teks di atas file, jadi gambar yang disalin dari browser, Finder,
    // WhatsApp, dsb. hanya menempelkan teks/nama file. Di sini gambar di clipboard selalu didahulukan.
    pasteHandler: ({ event, editor: ed, defaultPasteHandler }) => {
      const files = Array.from(event.clipboardData?.items ?? []).filter((i) => i.kind === "file" && i.type.startsWith("image/")).map((i) => i.getAsFile()).filter((f): f is File => !!f);
      if (!files.length) return defaultPasteHandler();
      // Kursor di dalam tabel: sisipkan gambar inline di sel itu.
      if (ed.getTextCursorPosition().block.type === "table") {
        void (async () => {
          for (const file of files) {
            const url = await upload(file).catch(() => undefined);
            if (url) ed.insertInlineContent([{ type: "inlineImage", props: { url, name: file.name || "gambar" } }, " "]);
          }
        })();
        return true;
      }
      void (async () => {
        let anchor = ed.getTextCursorPosition().block;
        for (const file of files) {
          const block = { type: "image", props: { name: file.name || "gambar" } } as PartialBlock;
          const id = Array.isArray(anchor.content) && anchor.content.length === 0 && anchor.type === "paragraph" ? ed.updateBlock(anchor, block).id : ed.insertBlocks([block], anchor, "after")[0].id;
          const url = await upload(file).catch(() => undefined);
          const now = ed.getBlock(id);
          if (!now) continue;
          if (url) ed.updateBlock(id, { props: { url } } as PartialBlock); else ed.removeBlocks([id]);
          anchor = ed.getBlock(id) ?? anchor;
        }
      })();
      return true;
    },
  });
  useEffect(() => { onReady?.(editor.document as unknown[]); }, [editor, onReady]);

  // Memblok teks dengan mouse: lihat aturan [data-selecting-text] di globals.css.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const root = document.documentElement;
    let active: HTMLElement | null = null;
    const end = () => {
      if (!active) return;
      active.removeAttribute("data-selecting"); active = null;
      delete root.dataset.selectingText;
    };
    const start = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const host = target.closest?.<HTMLElement>(".bn-editor");
      // Tombol, gambar, dan pengatur lebar punya perilaku geser sendiri.
      if (e.button !== 0 || !host || target.closest("button, input, textarea, select, img, video, [draggable='true'], .column-resize-handle, .bn-resize-handle")) return;
      active = host; host.setAttribute("data-selecting", ""); root.dataset.selectingText = "";
    };
    const move = (e: MouseEvent) => { if (active && !(e.buttons & 1)) end(); };
    wrap.addEventListener("mousedown", start);
    window.addEventListener("mousemove", move, true);
    // Setelah mouseup diproses komponen lain, supaya kutipan komentar tetap terbaca.
    window.addEventListener("mouseup", end);
    window.addEventListener("dragstart", end, true);
    window.addEventListener("blur", end);
    return () => {
      end();
      wrap.removeEventListener("mousedown", start);
      window.removeEventListener("mousemove", move, true);
      window.removeEventListener("mouseup", end);
      window.removeEventListener("dragstart", end, true);
      window.removeEventListener("blur", end);
    };
  }, []);

  const hidden = useMemo(() => new Set(["Video", "Audio", "File", "Pemisah halaman"]), []);
  const commandAliases: Record<string, string[]> = {
    "Teks": ["text", "paragraph", "paragraf"],
    "Judul 1": ["h1", "heading1", "heading 1"],
    "Judul 2": ["h2", "heading2", "heading 2"],
    "Judul 3": ["h3", "heading3", "heading 3"],
    "Daftar poin": ["bullet", "bullets", "poin"],
    "Daftar bernomor": ["number", "numbered", "nomor"],
    "Daftar centang": ["todo", "checklist", "centang"],
    "Daftar lipat": ["toggle", "lipat"],
    "Kutipan": ["quote", "kutipan"],
    "Garis pemisah": ["divider", "pemisah"],
    "Tabel": ["table", "tabel"],
    "Gambar": ["image", "gambar"],
    "Kode": ["code", "kode"],
    "2 kolom": ["kolom", "columns", "split", "bagi"],
    "3 kolom": ["kolom", "columns", "split", "bagi"],
  };

  const captureSelection = () => {
    // Bisa melintasi beberapa paragraf: semua paragraf yang diblok ikut masuk kutipan komentar.
    const anchor = anchorFromSelection(window.getSelection());
    onSelection?.(anchor);
    return anchor;
  };

  // Toolbar harus stabil: kalau dibuat ulang tiap render, tombol Comment diganti di antara mousedown dan mouseup sehingga klik hilang.
  const captureRef = useRef(captureSelection); captureRef.current = captureSelection;
  const commentRef = useRef(onComment); commentRef.current = onComment;
  const commentToolbar = useCallback((props: FormattingToolbarProps) => <FormattingToolbar {...props}>
    {getFormattingToolbarItems(props.blockTypeSelectItems)}
    <button type="button" className="script-comment-toolbar-button" title="Komentari teks terpilih" aria-label="Comment"
      onMouseDown={(event) => { event.preventDefault(); commentRef.current?.(captureRef.current()); }}
      onClick={(event) => { if (event.detail === 0) commentRef.current?.(captureRef.current()); }}>
      <MessageSquare size={15} strokeWidth={2} /> Comment
    </button>
  </FormattingToolbar>, []);

  return (
    <div ref={wrapRef} className="relative" onMouseMove={(e) => {
      const img = (e.target as HTMLElement).closest?.("img.bn-visual-media, img.block-editor-inline-image") as HTMLImageElement | null;
      if (img && wrapRef.current && img.currentSrc) {
        const r = img.getBoundingClientRect(), w = wrapRef.current.getBoundingClientRect();
        if (hoverImg?.el !== img) setHoverImg({ el: img, top: r.top - w.top + 6, left: r.right - w.left - 6 });
      } else if (hoverImg && !(e.target as HTMLElement).closest?.(".block-editor-download")) setHoverImg(null);
    }} onMouseLeave={() => setHoverImg(null)} onDropCapture={(e) => {
      // File gambar dijatuhkan ke sel tabel: bawaan BlockNote selalu membuat blok gambar di luar tabel,
      // jadi tangani sendiri: pindahkan kursor ke titik jatuh lalu sisipkan gambar inline di sel itu.
      if (!editable) return;
      const files = Array.from(e.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (!files.length || !(e.target as HTMLElement).closest?.("td, th")) return;
      e.preventDefault(); e.stopPropagation();
      const view = editor.prosemirrorView;
      // Posisi = akhir teks di sel itu (Selection.near dari posisi sel bisa melompat keluar tabel).
      const para = (e.target as HTMLElement).closest("td, th")?.querySelector("p");
      if (!para) return;
      let pos = view.posAtDOM(para, para.childNodes.length);
      void (async () => {
        for (const file of files) {
          const url = await upload(file).catch(() => undefined);
          if (!url) continue;
          // Sisipkan langsung di titik jatuh (bukan di kursor: editor bisa belum fokus dan kursor ada di tempat lain).
          const st = view.state;
          const at2 = Math.min(pos, st.doc.content.size);
          const node = st.schema.nodes.inlineImage.create({ url, name: file.name || "gambar" });
          view.dispatch(st.tr.insert(at2, node));
          pos = at2 + node.nodeSize;
        }
      })();
    }} onMouseUp={(e) => { if (!(e.target as HTMLElement).closest?.(".bn-formatting-toolbar, .script-comment-toolbar-button")) captureSelection(); }} onKeyUp={captureSelection}>
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={useSpvTheme ? spvTheme : resolvedTheme === "dark" ? "dark" : "light"}
      slashMenu={false}
      formattingToolbar={onComment ? false : undefined}
      onChange={() => onChange?.(editor.document as unknown[])}
      className="block-editor"
    >
      <SuggestionMenuController
        triggerCharacter="/"
        getItems={async (query) =>
          filterSuggestionItems([{title:"Tugas",subtext:"Tugas, subtugas dan progress",aliases:["tugas","tygas","task","progress"],group:"Dasar",icon:<ListChecks size={18}/>,onItemClick:()=>{const existing=scope==="project"?findProjectTaskBlock(editor.document):null;if(existing){const target=Array.from(wrapRef.current?.querySelectorAll<HTMLElement>("[data-task-block-id]")??[]).find(el=>el.dataset.taskBlockId===existing);target?.scrollIntoView({block:"nearest"});target?.focus({preventScroll:true});return;}insertOrUpdateBlockForSlashMenu(editor,{type:"taskList",props:{scope,tasks:"[]"}});}},...combineByGroup(getDefaultReactSlashMenuItems(editor), getMultiColumnSlashMenuItems(editor)).filter((i) => !hidden.has(i.title)).map((i) => ({
            ...i, aliases: [...(i.aliases ?? []), ...(commandAliases[i.title] ?? [])],
          }))], query)
        }
      />
      {editable&&mentionPeople&&<SuggestionMenuController triggerCharacter="@" getItems={async query=>filterSuggestionItems(mentionPeople.map(person=>({
        title:person.nickname,subtext:person.job_title??"",aliases:[person.job_title??""],group:"Tag anggota",icon:<AtSign size={18}/>,
        onItemClick:()=>editor.insertInlineContent([{type:"scriptMention",props:{userId:person.id,label:person.nickname}}," "])
      })),query)}/>}
      {onComment && <FormattingToolbarController formattingToolbar={commentToolbar} />}
    </BlockNoteView>
    {hoverImg && <button type="button" className="block-editor-download" style={{ top: hoverImg.top, left: hoverImg.left }} title="Unduh gambar" aria-label="Unduh gambar"
      onMouseDown={(e) => e.preventDefault()} onClick={() => void downloadImage(hoverImg.el.currentSrc || hoverImg.el.src, hoverImg.el.alt)}><Download size={14} strokeWidth={2.2} aria-hidden />Unduh</button>}
    {uploadMsg && <p role="status" aria-live="polite" className="mt-1 px-[54px] text-[12px] text-[var(--s3-muted)]">{uploadMsg} {uploadMsg !== "Mengunggah gambar…" && <button type="button" className="underline" onClick={() => setUploadMsg("")}>Tutup</button>}</p>}
    </div>
  );
}
