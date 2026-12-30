import type { QcAnnotation, QcItem, QcRound } from "@/lib/qc";

/** Balasan/catatan dari tabel qc_comments. Anotasi tetap di qc_rounds.annotations dan hanya dibaca di sini. */
export type QcComment = { id: string; thread: string | null; author_id: string; author_name: string; body: string; images: string[]; created_at: string };
export type QcStage = "draft" | "open" | "review" | "done" | "note";
export type QcThread = {
  key: string;
  stage: QcStage;
  author: string;
  authorId: string | null;
  at: string;
  text: string;
  images: string[];
  replies: QcComment[];
  /** Hanya untuk komentar revisi (anotasi). */
  ann?: QcAnnotation;
  round?: QcRound;
  /** Nomor yang sama dengan penanda di karya: urutan anotasi dalam putarannya. */
  no?: number;
  /** Anotasi putaran sebelumnya: dibuka sebagai rujukan pada karya versi sekarang. */
  earlier?: boolean;
  /** Catatan umum dari qc_comments (bisa dihapus pembuatnya). */
  comment?: QcComment;
};

export const QC_STAGE_LABEL: Record<QcStage, string> = { draft: "Belum dikirim", open: "Belum direvisi", review: "Perlu dicek", done: "Sudah ACC", note: "Catatan" };

/** Kalimat yang ditulis sistem, bukan orang: tidak perlu tampil sebagai catatan. */
const OTOMATIS = /^(Diteruskan oleh leader setelah ACC\.|Masih ada \d+ komentar yang belum ACC\.)$/;
export const catatanAsli = (text: string) => (OTOMATIS.test(text.trim()) ? "" : text.trim());

export const penilai = (item: QcItem, r: QcRound) =>
  r.reviewed_by === item.target_leader_id ? item.target_leader_name
    : r.annotations?.find((a) => a.authorId === r.reviewed_by)?.author ?? (r.reviewed_by || r.layer === 2 ? "SPV" : item.target_leader_name);

/** Video urut detik, Canva urut slide. Halaman PDF tidak, karena satu karya bisa berisi beberapa file. */
const urutan = (t: QcThread) => t.ann?.timestamp ?? (t.ann?.assetId ? 0 : t.ann?.page ?? 0);

/**
 * Susun daftar komentar panel QC: komentar revisi semua putaran di lapis ini + catatan + balasannya.
 * Murni tampilan; tidak mengubah anotasi, keputusan, atau skor.
 */
export function buildQcThreads({ item, shown, drafts, comments, acc }: { item: QcItem; shown: QcRound | null | undefined; drafts: QcAnnotation[]; comments: QcComment[]; acc: ReadonlySet<string> }): QcThread[] {
  const layer = shown?.layer ?? item.layer;
  const rounds = item.rounds.filter((r) => r.layer === layer && (!shown || r.round_no <= shown.round_no)).sort((a, b) => a.round_no - b.round_no);
  const latest = item.rounds.filter((r) => r.layer === layer).sort((a, b) => a.round_no - b.round_no).at(-1);
  const since = latest ? Date.parse(latest.submitted_at) : 0;
  const replies = (key: string) => comments.filter((c) => c.thread === key).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const out: QcThread[] = [];

  for (const r of rounds) {
    const open = r.decision === null;
    // Pada putaran yang sudah diputuskan, draf adalah revisi susulan: tampil setelah yang sudah terkirim.
    const sent = open ? [] : r.annotations ?? [];
    [...sent, ...(open || r.id === shown?.id ? drafts : [])].forEach((ann, i) => {
      const draft = i >= sent.length;
      const all = draft ? [] : replies(ann.id);
      const authorId = ann.authorId ?? r.reviewed_by ?? null;
      // Foto yang menyertai komentar disimpan sebagai balasan tanpa teks dari penulis yang sama; tampilkan menyatu.
      const own = all.filter((c) => !c.body.trim() && c.author_id === authorId);
      const rest = all.filter((c) => !own.includes(c));
      const askedAgain = rest.some((c) => c.author_id !== item.creator_id && Date.parse(c.created_at) >= since);
      const stage: QcStage = draft ? "draft"
        : layer < item.layer || item.status === "acc" || acc.has(ann.id) ? "done"
        : item.status === "menunggu" && !askedAgain ? "review" : "open";
      out.push({ key: ann.id, stage, author: ann.author, authorId, at: draft ? ann.createdAt : ann.addedAt ?? r.reviewed_at ?? ann.createdAt, text: ann.text ?? "", images: own.flatMap((c) => c.images), replies: rest, ann, round: r, no: i + 1, earlier: !!shown && r.id !== shown.id });
    });
    if (catatanAsli(r.note) || replies(`kirim-${r.id}`).length) out.push({ key: `kirim-${r.id}`, stage: "note", author: item.creator_name, authorId: item.creator_id, at: r.submitted_at, text: r.note, images: [], replies: replies(`kirim-${r.id}`), round: r });
    if (catatanAsli(r.keterangan) || replies(`ket-${r.id}`).length) out.push({ key: `ket-${r.id}`, stage: "note", author: penilai(item, r), authorId: r.reviewed_by ?? null, at: r.reviewed_at ?? r.submitted_at, text: r.keterangan, images: [], replies: replies(`ket-${r.id}`), round: r });
  }
  for (const c of comments) if (c.thread === null) out.push({ key: c.id, stage: "note", author: c.author_name, authorId: c.author_id, at: c.created_at, text: c.body, images: c.images, replies: replies(c.id), comment: c });

  // Catatan sejak kiriman terakhir di atas, lalu yang belum beres, yang sudah ACC, dan catatan lama paling bawah.
  const rank = (t: QcThread) => t.stage === "note" ? (Date.parse(t.at) >= since ? 0 : 5) : { draft: 1, open: 2, review: 3, done: 4 }[t.stage];
  return out.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t)
    || (a.t.stage === "note" ? b.t.at.localeCompare(a.t.at) : urutan(a.t) - urutan(b.t)) || a.i - b.i).map((x) => x.t);
}

/** Komentar revisi yang sudah terkirim tetapi belum ACC. */
export const belumAcc = (threads: QcThread[]) => threads.filter((t) => t.stage === "open" || t.stage === "review");
