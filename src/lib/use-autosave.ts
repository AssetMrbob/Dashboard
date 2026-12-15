"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pesanError } from "@/lib/errors";
import { isNewerVersion } from "@/lib/dashboard-sync";

export type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Simpan otomatis dengan deteksi bentrok edit.
 * Setiap simpan memakai `.eq("updated_at", versiTerakhir)`; kolom `updated_at` diperbarui server.
 * Bila 0 baris berubah karena versi di server sudah lain, simpan otomatis dihentikan (`conflict`).
 * Simpanan dijalankan berurutan supaya simpan kedua memakai versi hasil simpan pertama.
 */
export function useVersionedSave<Row extends { updated_at: string }>(opts: {
  supabase: SupabaseClient;
  table: string;
  id: string;
  version: string;
  select: string;
  onSaved: (row: Row, changes: Partial<Row>) => void;
}) {
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const version = useRef(opts.version);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inflight = useRef(0);
  const conflictRef = useRef(false);
  const [state, setState] = useState<SaveState>("idle");
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");

  const save = useCallback((changes: Partial<Row>): Promise<boolean> => {
    if (conflictRef.current) return Promise.resolve(false);
    inflight.current++;
    setState("saving");
    setError("");
    const run = async (): Promise<boolean> => {
      try {
        if (conflictRef.current) return false;
        const o = optsRef.current;
        const { data, error } = await o.supabase.from(o.table).update(changes as Record<string, unknown>)
          .eq("id", o.id).eq("updated_at", version.current).select(o.select);
        if (error) {
          setState("error");
          setError(`Gagal menyimpan. ${pesanError(error)}`);
          return false;
        }
        const row = (data as unknown as Row[] | null)?.[0];
        if (!row) {
          // 0 baris: versi berubah (diubah orang lain) atau tidak punya izin / sudah dihapus.
          const { data: now } = await o.supabase.from(o.table).select("updated_at").eq("id", o.id).maybeSingle<{ updated_at: string }>();
          setState("error");
          if (now && now.updated_at !== version.current) {
            conflictRef.current = true;
            setConflict(true);
          } else {
            setError(now ? "Perubahan tidak tersimpan. Anda mungkin tidak punya izin mengubah halaman ini." : "Halaman ini sudah dihapus.");
          }
          return false;
        }
        version.current = row.updated_at;
        o.onSaved(row, changes);
        setState("saved");
        return true;
      } finally {
        inflight.current--;
      }
    };
    const p = queue.current.then(run, run);
    queue.current = p.catch(() => undefined);
    return p;
  }, []);

  const busy = useCallback(() => inflight.current > 0, []);
  const adoptVersion=useCallback((next:string)=>{
    if(inflight.current||conflictRef.current||!isNewerVersion(next,version.current))return false;
    version.current=next;return true;
  },[]);
  return { save, state, setState, conflict, error, setError, busy, conflictRef,adoptVersion };
}

/**
 * Jaga perubahan yang belum tersimpan: simpan segera saat tab disembunyikan/ditutup,
 * dan minta konfirmasi `beforeunload` bila masih ada yang belum tersimpan.
 */
export function useLeaveGuard(isDirty: () => boolean, flush: () => void) {
  const ref = useRef({ isDirty, flush });
  // Selalu pakai fungsi terbaru tanpa menulis ref saat render (aturan react-hooks/refs).
  useEffect(() => { ref.current = { isDirty, flush }; });
  const skip = useRef(false);
  useEffect(() => {
    const onBefore = (e: BeforeUnloadEvent) => {
      if (skip.current) return;
      ref.current.flush();
      if (ref.current.isDirty()) { e.preventDefault(); e.returnValue = ""; }
    };
    const onHidden = () => { if (document.visibilityState === "hidden") ref.current.flush(); };
    window.addEventListener("beforeunload", onBefore);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("beforeunload", onBefore);
      document.removeEventListener("visibilitychange", onHidden);
      ref.current.flush(); // pindah halaman di dalam aplikasi: simpan yang tertunda
    };
  }, []);
  /** Muat ulang tanpa dialog konfirmasi (dipakai tombol "Muat ulang" saat bentrok). */
  return useCallback(() => { skip.current = true; window.location.reload(); }, []);
}
