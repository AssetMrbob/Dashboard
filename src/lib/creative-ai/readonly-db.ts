import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** RPC baca yang dipakai loader dashboard. Selain daftar ini ditolak. */
const READ_RPC = new Set(["dash_daily", "dash_activity", "kpi_effective_weights", "kpi_stale_ids", "kpi_todo_production", "project_rosters"]);
const WRITES = new Set(["insert", "update", "upsert", "delete"]);

/**
 * Klien baca-saja untuk data bisnis. Tetap memakai sesi user (RLS), tetapi semua operasi tulis
 * diblokir di level kode sehingga Creative AI tidak mungkin mengubah KPI, to-do, laporan, atau role.
 */
export function readOnlyDb(db: SupabaseClient): SupabaseClient {
  return new Proxy(db, {
    get(target, prop) {
      if (prop === "from") return (table: string) => new Proxy(target.from(table), {
        get(q, p) {
          if (typeof p === "string" && WRITES.has(p)) return () => { throw new Error("Creative AI hanya membaca data"); };
          const v = Reflect.get(q, p, q);
          return typeof v === "function" ? v.bind(q) : v;
        },
      });
      if (prop === "rpc") return (fn: string, args?: Record<string, unknown>) => {
        // Penanda validasi usang adalah tulisan bawaan halaman KPI; dari AI dilewati.
        if (fn === "kpi_mark_stale") return Promise.resolve({ data: null, error: null });
        if (!READ_RPC.has(fn)) throw new Error("RPC tidak diizinkan untuk Creative AI");
        return target.rpc(fn, args);
      };
      if (prop === "auth" || prop === "storage" || prop === "functions" || prop === "schema" || prop === "channel" || prop === "realtime") throw new Error("Tidak tersedia untuk Creative AI");
      const v = Reflect.get(target, prop, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}
