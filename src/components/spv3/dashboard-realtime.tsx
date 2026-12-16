"use client";
import {useEffect} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {SYNC_EVENT,isSyncSignal,shouldRefreshRoute,type SyncSignal} from "@/lib/dashboard-sync";

/** Private channels share one socket per tab; only invalidation scopes travel on them. */
export function DashboardRealtime() {
  const router = useRouter();
  const fixture = useSearchParams().get("mode") === "fixture";
  useEffect(() => {
    if (fixture) return;
    const db = createClient();
    let alive = true, connected = false, timer: ReturnType<typeof setTimeout> | undefined;
    const channels: ReturnType<typeof db.channel>[] = [];
    let relay: BroadcastChannel | undefined;
    const subscribed = new Set<string>();
    const pending = new Set<SyncSignal>();
    // Hemat database: banyak tab di banyak HP/laptop menerima sinyal yang sama. Supaya tidak memuat ulang
    // bersamaan, tunggu sebentar dengan jeda acak, beri jarak minimal antar muat ulang, dan tab yang
    // tidak sedang dilihat cukup menandai "perlu diperbarui" lalu memuat ulang saat dibuka lagi.
    const MIN_GAP = 15000;
    let lastRun = 0, dirty = false;
    const flush = () => {
      timer = undefined;
      if (!alive) return;
      if (document.visibilityState !== "visible") { dirty = true; return; }
      const batch = new Set(pending);
      pending.clear();
      dirty = false;
      lastRun = Date.now();
      if (batch.has("all")) window.dispatchEvent(new CustomEvent(SYNC_EVENT,{detail:"all"}));
      else for (const value of batch) window.dispatchEvent(new CustomEvent(SYNC_EVENT,{detail:value}));
      if (shouldRefreshRoute(window.location.pathname,batch)) router.refresh();
    };
    const arm = () => {
      if (timer !== undefined) return;
      const wait = Math.max(500 + Math.random() * 2500, lastRun + MIN_GAP - Date.now());
      timer = setTimeout(flush, wait);
    };
    const schedule = (scope: SyncSignal) => {
      if (!alive) return;
      pending.add(scope);
      if (document.visibilityState !== "visible") { dirty = true; return; }
      arm();
    };
    const resync = () => schedule("all");
    // Tab dibuka lagi: perbarui hanya bila ada perubahan tertunda atau sudah lama (lebih dari 2 menit).
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (dirty && pending.size) arm();
      else if (Date.now() - lastRun > 120000) resync();
    };
    const onFocus = onVisible;
    const connect = async () => {
      try {
        const {data:{session}} = await db.auth.getSession();
        if (!alive || !session) return;
        await db.realtime.setAuth();
        if (!alive) return;
        // Relay only to tabs of the same authenticated account. Incoming relay messages
        // are never rebroadcast, preventing loops. Each tab also has its own server channel.
        if (typeof BroadcastChannel !== "undefined") {
          try {
            relay = new BroadcastChannel("mrbob:sync:" + session.user.id);
            relay.onmessage = ({data}) => { if (isSyncSignal(data)) schedule(data); };
          } catch { /* Desktop/webview may disable BroadcastChannel. Server channels still work. */ }
        }
        for (const topic of ["dashboard:invalidate", "dashboard:user:" + session.user.id]) {
          const channel = db.channel(topic,{config:{private:true}})
            .on("broadcast",{event:"invalidate"},({payload}) => {
              if (!isSyncSignal(payload?.scope)) return;
              schedule(payload.scope);
              if (document.visibilityState === "visible") relay?.postMessage(payload.scope);
            })
            .subscribe(status => {
              if (!alive) return;
              if (status === "SUBSCRIBED") subscribed.add(topic); else subscribed.delete(topic);
              connected = subscribed.size === 2;
              if (status === "SUBSCRIBED") resync();
            });
          channels.push(channel);
        }
      } catch { connected = false; }
    };
    void connect();
    window.addEventListener("online",resync);
    window.addEventListener("focus",onFocus);
    window.addEventListener("pageshow",resync);
    document.addEventListener("visibilitychange",onVisible);
    // Safety net for disconnected sockets or missed changes, never a full browser reload.
    const fallback = setInterval(() => {
      if (document.visibilityState === "visible" && !connected) resync();
    }, 60000);
    const reconcile = setInterval(onVisible, 600000);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(fallback);
      clearInterval(reconcile);
      window.removeEventListener("online",resync);
      window.removeEventListener("focus",onFocus);
      window.removeEventListener("pageshow",resync);
      document.removeEventListener("visibilitychange",onVisible);
      relay?.close();
      for (const channel of channels) void db.removeChannel(channel);
    };
  }, [router,fixture]);
  return null;
}
