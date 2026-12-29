import type { SupabaseClient } from "@supabase/supabase-js";

/** Pengirim notifikasi untuk tampilan ala WhatsApp. null = notifikasi sistem. */
export type Sender = { id: string; name: string; avatar: string | null };
export type QcRef = { title: string; type: string; creator_id: string; target_leader_id: string };
type Row = { id: string; kind: string; title: string; body: string; actor_id?: string | null };

const TIPE: Record<string, string> = { naskah: "naskah", desain: "desain", video: "video" };

/** Judul karya dari judul notifikasi QC ("Pengajuan QC: X", "Revisi ke-1: X", "ACC SPV: X"). */
export function qcJudul(title: string): string {
  const i = title.indexOf(": ");
  return i >= 0 ? title.slice(i + 2).trim() : title.trim();
}

const isSpv = (title: string) => /\(SPV\)|SPV:/.test(title);

/**
 * Siapa yang memicu notifikasi QC: pengaju untuk pengajuan / kirim ulang, penilai untuk
 * ACC / revisi / tolak / teruskan. Penilai lapis SPV = Super Admin.
 */
export function qcActorId(n: Row, qc: QcRef | undefined, spvId: string | null): string | null {
  if (!qc) return null;
  if (n.kind === "qc_submission" || n.kind === "qc_resubmit") return qc.creator_id;
  if (n.kind === "qc_forward") return qc.target_leader_id;
  if (["qc_acc", "qc_revisi", "qc_ditolak"].includes(n.kind)) return isSpv(n.title) ? spvId : qc.target_leader_id;
  return null;
}

/** Kalimat pesan setelah nama pengirim, mis. "meminta QC naskah “Judul”". null = pakai judul asli. */
export function senderMessage(n: Row, type: string | null): string | null {
  const judul = qcJudul(n.title);
  const t = type && TIPE[type] ? `${TIPE[type]} ` : "";
  switch (n.kind) {
    case "qc_submission": return `meminta QC ${t}“${judul}”`;
    case "qc_resubmit": return `mengirim ulang revisi ${t}“${judul}”`;
    case "qc_revisi": return `meminta revisi ${t}“${judul}”`;
    case "qc_acc": return `menyetujui (ACC) ${t}“${judul}”`;
    case "qc_ditolak": return `menolak ${t}“${judul}”`;
    case "qc_forward": return `meneruskan ${t}“${judul}” ke SPV`;
    case "qc_comment": return `berkomentar di QC ${t}“${judul}”`;
    default: return null;
  }
}

/** Isi tambahan hanya bila tidak mengulang nama pengirim (mis. "Bayu mengajukan karya..."). */
export function extraBody(body: string, sender: Sender | null): string {
  const b = body.trim();
  if (!b) return "";
  if (sender && b.toLowerCase().startsWith(sender.name.toLowerCase() + " ")) return "";
  return b;
}

/**
 * Lengkapi notifikasi dengan pengirim (foto + nama) dan jenis karya QC.
 * Hanya SELECT; gagal = tetap tampil seperti biasa tanpa pengirim.
 */
export async function loadSenders(db: SupabaseClient, rows: Row[]): Promise<Record<string, { sender: Sender | null; type: string | null }>> {
  const out: Record<string, { sender: Sender | null; type: string | null }> = {};
  if (!rows.length) return out;
  try {
    // actor_id dipakai bila kolomnya sudah ada di database; kalau belum, error diabaikan.
    const actors = await db.from("notifications").select("id,actor_id").in("id", rows.map((r) => r.id));
    const actorById: Record<string, string | null> = {};
    if (!actors.error) for (const a of (actors.data ?? []) as { id: string; actor_id: string | null }[]) actorById[a.id] = a.actor_id;

    const qcRows = rows.filter((r) => r.kind.startsWith("qc_"));
    const judul = [...new Set(qcRows.map((r) => qcJudul(r.title)))];
    const [qcRes, spvRes] = await Promise.all([
      judul.length ? db.from("qc_items").select("title,type,creator_id,target_leader_id,created_at").in("title", judul).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
      qcRows.length ? db.from("profiles").select("id").eq("role", "super_admin").limit(1) : Promise.resolve({ data: [], error: null }),
    ]);
    const qcByTitle: Record<string, QcRef> = {};
    for (const q of (qcRes.data ?? []) as QcRef[]) if (!qcByTitle[q.title]) qcByTitle[q.title] = q;
    const spvId = ((spvRes.data ?? []) as { id: string }[])[0]?.id ?? null;

    const pick: Record<string, { actor: string | null; type: string | null }> = {};
    for (const r of rows) {
      const qc = r.kind.startsWith("qc_") ? qcByTitle[qcJudul(r.title)] : undefined;
      pick[r.id] = { actor: actorById[r.id] ?? qcActorId(r, qc, spvId), type: qc?.type ?? null };
    }
    const ids = [...new Set(Object.values(pick).map((p) => p.actor).filter((x): x is string => !!x))];
    // Staff hanya boleh membaca profil sendiri (RLS), jadi nama pengirim diambil lewat
    // notification_senders (hanya orang yang pernah mengirim notifikasi ke akun ini).
    let profs: { data: unknown[] | null } = { data: [] };
    if (ids.length) {
      const viaRpc = await db.rpc("notification_senders", { p_ids: ids });
      profs = !viaRpc.error ? viaRpc : await db.from("profiles").select("id,nickname,avatar_url").in("id", ids);
    }
    const byId: Record<string, Sender> = {};
    for (const p of (profs.data ?? []) as { id: string; nickname: string; avatar_url: string | null }[]) byId[p.id] = { id: p.id, name: p.nickname.replace(/^Anggota\s+/, ""), avatar: p.avatar_url };
    for (const r of rows) out[r.id] = { sender: pick[r.id].actor ? byId[pick[r.id].actor!] ?? null : null, type: pick[r.id].type };
  } catch {
    // Tampilan tetap jalan tanpa pengirim.
  }
  return out;
}
