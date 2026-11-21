"use client";
import "@blocknote/core/fonts/inter.css";
import "@blocknote/mantine/style.css";
import { useMemo } from "react";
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
export default function BlockEditor({ initial, onChange, editable = true, userId }: {
  initial: unknown[];
  onChange?: (blocks: unknown[]) => void;
  editable?: boolean;
  userId: string;
  /** Tidak dipakai lagi (path bucket `konten` kini `<user_id>/<uuid>.<ext>`); dibiarkan agar pemanggil tidak berubah. */
  folder?: string;
}) {
  const { resolvedTheme } = useTheme();
  const editor = useCreateBlockNote({
    dictionary: id,
    initialContent: initial?.length ? (initial as PartialBlock[]) : undefined,
    // Simpan referensi stabil storage://konten/...; ubah ke signed URL saat ditampilkan.
    uploadFile: (file: File) => uploadKonten(file, userId),
    resolveFileUrl: (url: string) => resolveStorageUrl(url).catch(() => ""),
  });

  const hidden = useMemo(() => new Set(["Video", "Audio", "File", "Pemisah halaman", "Kode"]), []);

  return (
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
          filterSuggestionItems(getDefaultReactSlashMenuItems(editor).filter((i) => !hidden.has(i.title)), query)
        }
      />
    </BlockNoteView>
  );
}
