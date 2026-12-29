"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { removeKontenRef, uploadKonten } from "@/lib/upload";
import { pesanError } from "@/lib/errors";
import type { QcComment } from "@/lib/qc-thread";

/** Balasan, catatan, foto, dan ACC per komentar QC. `ready` false = tabelnya belum ada, panel tetap jalan tanpa fitur ini. */
export function useQcComments(itemId: string, viewerId: string, enabled: boolean, people: (string | null | undefined)[]) {
  const [comments, setComments] = useState<QcComment[]>([]);
  const [acc, setAcc] = useState<ReadonlySet<string>>(new Set());
  const [avatars, setAvatars] = useState<Record<string, string | null>>({});
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    if (!enabled) return;
    const db = createClient();
    const [c, a] = await Promise.all([
      db.from("qc_comments").select("id,thread,author_id,author_name,body,images,created_at").eq("item_id", itemId).order("created_at").returns<QcComment[]>(),
      db.from("qc_comment_acc").select("annotation_id").eq("item_id", itemId).returns<{ annotation_id: string }[]>(),
    ]);
    if (!alive.current || c.error || a.error) return;
    setComments(c.data ?? []); setAcc(new Set((a.data ?? []).map((r) => r.annotation_id))); setReady(true);
  }, [enabled, itemId]);
  useEffect(() => {
    alive.current = true;
    void refresh();
    const again = () => { if (document.visibilityState === "visible") void refresh(); };
    const timer = window.setInterval(again, 30000);
    document.addEventListener("visibilitychange", again);
    return () => { alive.current = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", again); };
  }, [refresh]);

  const ids = [...new Set([...people, ...comments.map((c) => c.author_id)].filter((x): x is string => !!x))].sort().join(",");
  useEffect(() => {
    if (!enabled || !ids) return;
    let on = true;
    void createClient().from("profiles").select("id,avatar_url").in("id", ids.split(",")).returns<{ id: string; avatar_url: string | null }[]>()
      .then(({ data }) => { if (on && data) setAvatars(Object.fromEntries(data.map((p) => [p.id, p.avatar_url]))); });
    return () => { on = false; };
  }, [enabled, ids]);

  const run = async (fn: () => Promise<{ error: unknown }>): Promise<string | null> => {
    if (lock.current) return "Tunggu proses sebelumnya selesai.";
    lock.current = true; setBusy(true);
    try { const { error } = await fn(); if (error) return pesanError(error as Error, "qc.comment"); await refresh(); return null; }
    catch (e) { return pesanError(e as Error, "qc.comment"); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  };
  /** Mengembalikan pesan error, atau null bila berhasil. */
  const send = (thread: string | null, body: string, files: File[]) => run(async () => {
    const images: string[] = [];
    try { for (const f of files) images.push(await uploadKonten(f, viewerId)); }
    catch (e) { images.forEach((ref) => void removeKontenRef(ref)); throw e; }
    return createClient().from("qc_comments").insert({ item_id: itemId, thread, body: body.trim(), images });
  });
  const remove = (c: QcComment) => run(async () => {
    const r = await createClient().from("qc_comments").delete().eq("id", c.id);
    if (!r.error) c.images.forEach((ref) => void removeKontenRef(ref));
    return r;
  });
  const setAccepted = (annotationId: string, on: boolean) => run(async () => on
    ? createClient().from("qc_comment_acc").insert({ item_id: itemId, annotation_id: annotationId }).then((r) => r.error?.code === "23505" ? { error: null } : r)
    : createClient().from("qc_comment_acc").delete().eq("item_id", itemId).eq("annotation_id", annotationId));
  return { comments, acc, avatars, ready, busy, send, remove, setAccepted };
}
