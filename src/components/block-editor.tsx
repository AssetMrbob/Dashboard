"use client";
import "@blocknote/mantine/style.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { MessageSquare } from "lucide-react";
import { filterSuggestionItems, type PartialBlock } from "@blocknote/core";
import { useCreateBlockNote, SuggestionMenuController, getDefaultReactSlashMenuItems, FormattingToolbar, FormattingToolbarController, getFormattingToolbarItems } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import { id } from "@/lib/blocknote-id";
import { uploadKonten } from "@/lib/upload";
import { resolveStorageUrl } from "@/lib/storage-url";

/**
 * Editor blok ala Notion (ketik "/"). Isi disimpan sebagai JSON blok.
 * Dipakai bersama: Target Mingguan (Phase 3) dan Kalender Konten (Phase 4).
 */
export default function BlockEditor({ initial, onChange, editable = true, userId, allowUpload = true, onSelection, onComment, onReady, useSpvTheme = false }: {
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
}) {
  const lastAnchor = useRef<{ blockId: string; quote: string; start?: number } | null>(null);
  const { resolvedTheme } = useTheme();
  const [spvTheme, setSpvTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    if (!useSpvTheme) return;
    const read = () => setSpvTheme(document.documentElement.dataset.spv3 === "dark" ? "dark" : "light");
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-spv3"] });
    return () => observer.disconnect();
  }, [useSpvTheme]);
  const editor = useCreateBlockNote({
    dictionary: id,
    initialContent: initial?.length ? (initial as PartialBlock[]) : undefined,
    // Simpan referensi stabil storage://konten/...; ubah ke signed URL saat ditampilkan.
    uploadFile: (file: File) => allowUpload ? uploadKonten(file, userId) : Promise.reject(new Error("Unggah tidak tersedia di pratinjau.")),
    resolveFileUrl: (url: string) => resolveStorageUrl(url).catch(() => ""),
  });
  useEffect(() => { onReady?.(editor.document as unknown[]); }, [editor, onReady]);

  const hidden = useMemo(() => new Set(["Video", "Audio", "File", "Pemisah halaman"]), []);
  const commandAliases: Record<string, string[]> = {
    "Teks": ["text", "paragraph", "paragraf"],
    "Judul 1": ["h1", "heading1", "heading 1"],
    "Judul 2": ["h2", "heading2", "heading 2"],
    "Judul 3": ["h3", "heading3", "heading 3"],
    "Daftar poin": ["bullet", "bullets", "poin"],
    "Daftar bernomor": ["number", "numbered", "nomor"],
    "Daftar centang": ["todo", "checklist", "tugas"],
    "Daftar lipat": ["toggle", "lipat"],
    "Kutipan": ["quote", "kutipan"],
    "Garis pemisah": ["divider", "pemisah"],
    "Tabel": ["table", "tabel"],
    "Gambar": ["image", "gambar"],
    "Kode": ["code", "kode"],
  };

  const captureSelection = () => {
    const selection = window.getSelection();
    let quote = selection?.toString().trim() ?? "";
    const range = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
    const start = range?.startContainer;
    const end = range?.endContainer;
    const startElement = start instanceof Element ? start : start?.parentElement;
    const endElement = end instanceof Element ? end : end?.parentElement;
    const block = startElement?.closest<HTMLElement>("[data-id]");
    if (!quote || !range || !block) {
      onSelection?.(null);
      lastAnchor.current = null;
      return null;
    }
    const content = block.querySelector(".bn-inline-content") ?? block;
    let offset: number | undefined;
    try {
      const before = document.createRange();
      before.selectNodeContents(content);
      before.setEnd(range.startContainer, range.startOffset);
      offset = before.toString().length;
    } catch { /* fallback: locate the quote within the block */ }
    if (endElement?.closest("[data-id]") !== block && offset !== undefined) {
      quote = (content.textContent ?? "").slice(offset).trim();
    }
    if (!quote) return null;
    const anchor = { blockId: block.dataset.id!, quote, start: offset };
    onSelection?.(anchor);
    lastAnchor.current = anchor;
    return anchor;
  };

  return (
    <div onMouseUp={captureSelection} onKeyUp={captureSelection}>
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
          filterSuggestionItems(getDefaultReactSlashMenuItems(editor).filter((i) => !hidden.has(i.title)).map((i) => ({
            ...i, aliases: [...(i.aliases ?? []), ...(commandAliases[i.title] ?? [])],
          })), query)
        }
      />
      {onComment && <FormattingToolbarController formattingToolbar={(props) => <FormattingToolbar {...props}>
        {getFormattingToolbarItems(props.blockTypeSelectItems)}
        <button type="button" className="script-comment-toolbar-button" title="Komentari teks terpilih" aria-label="Comment"
          onMouseDown={(event) => event.preventDefault()} onClick={() => onComment(captureSelection() ?? lastAnchor.current)}>
          <MessageSquare size={15} strokeWidth={2} /> Comment
        </button>
      </FormattingToolbar>} />}
    </BlockNoteView>
    </div>
  );
}
