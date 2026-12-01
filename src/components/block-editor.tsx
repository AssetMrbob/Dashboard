"use client";
import "@blocknote/mantine/style.css";
import { useEffect, useMemo } from "react";
import { useTheme } from "next-themes";
import { filterSuggestionItems, type PartialBlock } from "@blocknote/core";
import { useCreateBlockNote, SuggestionMenuController, getDefaultReactSlashMenuItems } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/mantine";
import { id } from "@/lib/blocknote-id";
import { uploadKonten } from "@/lib/upload";
import { resolveStorageUrl } from "@/lib/storage-url";

/**
 * Editor blok ala Notion (ketik "/"). Isi disimpan sebagai JSON blok.
 * Dipakai bersama: Target Mingguan (Phase 3) dan Kalender Konten (Phase 4).
 */
export default function BlockEditor({ initial, onChange, editable = true, userId, allowUpload = true, onSelection, onReady }: {
  initial: unknown[];
  onChange?: (blocks: unknown[]) => void;
  editable?: boolean;
  /** Pemilik folder upload: bucket `konten` path `<user_id>/<uuid>.<ext>`. */
  userId: string;
  /** Preview tidak boleh mengunggah ke storage produksi. */
  allowUpload?: boolean;
  onSelection?: (anchor: { blockId: string; quote: string } | null) => void;
  onReady?: (blocks: unknown[]) => void;
}) {
  const { resolvedTheme } = useTheme();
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
    if (!onSelection) return;
    const selection = window.getSelection();
    const quote = selection?.toString().trim() ?? "";
    const node = selection?.anchorNode;
    const element = node instanceof Element ? node : node?.parentElement;
    const blockId = element?.closest<HTMLElement>("[data-id]")?.dataset.id;
    onSelection(quote && blockId ? { blockId, quote } : null);
  };

  return (
    <div onMouseUp={captureSelection} onKeyUp={captureSelection}>
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      slashMenu={false}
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
    </BlockNoteView>
    </div>
  );
}
