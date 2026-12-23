/**
 * Kutipan komentar naskah yang bisa melintasi beberapa paragraf (blok BlockNote).
 *
 * Format tetap kompatibel dengan data lama: `blockId` = blok awal, `start` = posisi di blok awal,
 * `quote` = teks terpilih. Bila seleksi melewati beberapa blok, teks tiap blok digabung dengan "\n".
 * Komentar lama (tanpa "\n") tetap dicari di satu blok saja seperti sebelumnya.
 */
export type CommentAnchor = { blockId: string; quote: string; start?: number };

const INLINE = ".bn-inline-content";

function inlineOf(block: Element): Element {
  return block.querySelector(INLINE) ?? block;
}

/** Semua isi teks blok di editor, urut sesuai tampilan. */
function inlineList(from: Element): Element[] {
  const root = from.closest(".bn-editor") ?? from.ownerDocument.body;
  return Array.from(root.querySelectorAll(INLINE));
}

function textNodes(content: Element): Text[] {
  const walker = content.ownerDocument.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

function locate(nodes: Text[], offset: number): { node: Text; offset: number } | null {
  let cursor = 0;
  for (const node of nodes) {
    if (offset <= cursor + node.data.length) return { node, offset: offset - cursor };
    cursor += node.data.length;
  }
  return null;
}

function offsetIn(content: Element, container: Node, offset: number): number | undefined {
  try {
    const before = content.ownerDocument.createRange();
    before.selectNodeContents(content);
    before.setEnd(container, offset);
    return before.toString().length;
  } catch {
    return undefined;
  }
}

/** Ubah seleksi browser menjadi anchor komentar. Mengembalikan null bila seleksi kosong. */
export function anchorFromSelection(selection: Selection | null): CommentAnchor | null {
  if (!selection || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const asElement = (node: Node) => (node instanceof Element ? node : node.parentElement);
  const startBlock = asElement(range.startContainer)?.closest<HTMLElement>("[data-id]");
  const endBlock = asElement(range.endContainer)?.closest<HTMLElement>("[data-id]");
  if (!startBlock || !selection.toString().trim()) return null;
  const startContent = inlineOf(startBlock);
  const startOffset = offsetIn(startContent, range.startContainer, range.startOffset);

  // Seleksi di dalam satu blok: perilaku lama.
  if (!endBlock || endBlock === startBlock || startOffset === undefined) {
    const raw = selection.toString();
    const quote = raw.trim();
    if (!quote) return null;
    const lead = raw.length - raw.trimStart().length;
    const full = startContent.textContent ?? "";
    const start = startOffset !== undefined && full.slice(startOffset + lead, startOffset + lead + quote.length) === quote ? startOffset + lead : startOffset;
    return { blockId: startBlock.dataset.id!, quote, start };
  }

  // Seleksi melintasi beberapa blok: ambil potongan tiap blok dari awal sampai akhir.
  const list = inlineList(startBlock);
  const endContent = inlineOf(endBlock);
  const from = list.indexOf(startContent);
  const to = list.indexOf(endContent);
  if (from < 0 || to < from) return null;
  const endOffset = offsetIn(endContent, range.endContainer, range.endOffset) ?? (endContent.textContent ?? "").length;
  const parts = list.slice(from, to + 1).map((content, index, all) => {
    const text = content.textContent ?? "";
    const a = index === 0 ? startOffset : 0;
    const b = index === all.length - 1 ? endOffset : text.length;
    return { content, offset: a, text: text.slice(a, Math.max(a, b)) };
  });
  // Buang paragraf kosong di ujung (mis. seleksi mulai tepat di akhir paragraf).
  while (parts.length && !parts[0].text.trim()) parts.shift();
  while (parts.length && !parts[parts.length - 1].text.trim()) parts.pop();
  if (!parts.length) return null;
  const first = parts[0];
  const lead = first.text.length - first.text.trimStart().length;
  first.text = first.text.trimStart();
  first.offset += lead;
  const last = parts[parts.length - 1];
  last.text = last.text.trimEnd();
  const block = first.content.closest<HTMLElement>("[data-id]");
  if (!block?.dataset.id) return null;
  return { blockId: block.dataset.id, quote: parts.map((p) => p.text).join("\n"), start: first.offset };
}

/** Range untuk menyorot kutipan. Null bila teks sudah berubah (penanda jatuh ke blok awal). */
export function rangeForQuote(block: HTMLElement, quote: string, start?: number): Range | null {
  const content = inlineOf(block);
  const nodes = textNodes(content);
  const full = nodes.map((node) => node.data).join("");
  const doc = block.ownerDocument;

  if (!quote.includes("\n")) {
    const from = start !== undefined && full.slice(start, start + quote.length) === quote ? start : full.indexOf(quote);
    if (from < 0) return null;
    const a = locate(nodes, from), b = locate(nodes, from + quote.length);
    if (!a || !b) return null;
    const range = doc.createRange();
    range.setStart(a.node, a.offset); range.setEnd(b.node, b.offset);
    return range;
  }

  const parts = quote.split("\n");
  const head = parts[0];
  const from = start !== undefined && full.slice(start) === head ? start : full.endsWith(head) ? full.length - head.length : -1;
  if (from < 0) return null;
  const list = inlineList(block);
  const index = list.indexOf(content);
  if (index < 0 || index + parts.length - 1 >= list.length) return null;
  for (let i = 1; i < parts.length - 1; i++) {
    if ((list[index + i].textContent ?? "") !== parts[i]) return null;
  }
  const tailContent = list[index + parts.length - 1];
  const tail = parts[parts.length - 1];
  if (!(tailContent.textContent ?? "").startsWith(tail)) return null;
  const a = locate(nodes, from);
  const b = locate(textNodes(tailContent), tail.length);
  if (!a) return null;
  const range = doc.createRange();
  range.setStart(a.node, a.offset);
  if (b) range.setEnd(b.node, b.offset); else range.setEnd(tailContent, 0);
  return range;
}
