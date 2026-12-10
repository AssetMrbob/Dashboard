import { parseTaskNodes, taskLines } from "@/lib/editor-tasks";
/** Convert stored BlockNote JSON into complete plain text for the copy action. */
export function blocksToText(blocks: unknown[]): string {
  const inline = (value: unknown): string => {
    if (typeof value === "string") return value;
    if (!Array.isArray(value)) return "";
    return value.map((part) => {
      if (!part || typeof part !== "object") return "";
      const item = part as { type?: string; text?: string; content?: unknown; href?: string; props?: {label?:string} };
      if(item.type==="scriptMention")return "@"+(item.props?.label??"Anggota");
      return item.text ?? inline(item.content) ?? item.href ?? "";
    }).join("");
  };
  const walk = (value: unknown): string[] => {
    if (!Array.isArray(value)) return [];
    return value.flatMap((raw) => {
      if (!raw || typeof raw !== "object") return [];
      const b = raw as { type?: string; content?: unknown; children?: unknown; props?: { url?: string; scope?:string;tasks?:string } };
      if(b.type==="taskList")return b.props?.scope==="project"?["[Tugas Project]",...walk(b.children)]:[...taskLines(parseTaskNodes(b.props?.tasks??"[]")),...walk(b.children)];
      const body = inline(b.content);
      const line = b.type === "divider" ? "---" : b.type === "image" ? `[Gambar] ${b.props?.url ?? ""}` : b.type === "checkListItem" ? `- [ ] ${body}` : b.type === "bulletListItem" ? `- ${body}` : b.type === "numberedListItem" ? `1. ${body}` : b.type === "heading" ? `# ${body}` : body;
      const table = b.content && typeof b.content === "object" && !Array.isArray(b.content)
        ? b.content as { rows?: { cells: unknown[] }[] } : null;
      const rows = (table?.rows ?? []).map((row) => row.cells.map((cell) => {
        if (cell && typeof cell === "object" && !Array.isArray(cell) && "content" in cell)
          return inline((cell as { content: unknown }).content);
        return inline(cell);
      }).join("\t"));
      return [line, ...rows, ...walk(b.children)].filter(Boolean);
    });
  };
  return walk(blocks).join("\n\n");
}
