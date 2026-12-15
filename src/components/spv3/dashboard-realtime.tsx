"use client";
import {useEffect} from "react";
import {useRouter,useSearchParams} from "next/navigation";
import {createClient} from "@/lib/supabase/client";
import {SYNC_EVENT,isSyncSignal,shouldRefreshRoute,type SyncSignal} from "@/lib/dashboard-sync";

/** One private socket channel per dashboard tab. No row data travels through this channel. */
export function DashboardRealtime() {
  const router = useRouter();
  const fixture = useSearchParams().get("mode") === "fixture";
  useEffect(() => {
    if (fixture) return;
    const db = createClient();
    let alive = true, connected = false, timer: ReturnType<typeof setTimeout> | undefined;
    let channel: ReturnType<typeof db.channel> | undefined;
    const pending = new Set<SyncSignal>();
    const schedule = (scope: SyncSignal) => {
      if (!alive) return;
      pending.add(scope);
      if (timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (!alive) return;
        const batch = new Set(pending);
        pending.clear();
        if (batch.has("all")) window.dispatchEvent(new CustomEvent(SYNC_EVENT,{detail:"all"}));
        else for (const value of batch) window.dispatchEvent(new CustomEvent(SYNC_EVENT,{detail:value}));
        if (shouldRefreshRoute(window.location.pathname,batch)) router.refresh();
      }, 350);
    };
    const resync = () => schedule("all");
    const onVisible = () => { if (document.visibilityState === "visible") resync(); };
    const onFocus = () => { if (document.visibilityState === "visible") resync(); };
    const connect = async () => {
      try {
        const {data:{session}} = await db.auth.getSession();
        if (!alive || !session) return;
        await db.realtime.setAuth();
        if (!alive) return;
        channel = db.channel("dashboard:invalidate",{config:{private:true}})
          .on("broadcast",{event:"invalidate"},({payload}) => {
            if (isSyncSignal(payload?.scope)) schedule(payload.scope);
          })
          .subscribe(status => {
            if (!alive) return;
            connected = status === "SUBSCRIBED";
            if (connected) resync();
          });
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
    }, 15000);
    const reconcile = setInterval(onVisible, 120000);
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(fallback);
      clearInterval(reconcile);
      window.removeEventListener("online",resync);
      window.removeEventListener("focus",onFocus);
      window.removeEventListener("pageshow",resync);
      document.removeEventListener("visibilitychange",onVisible);
      if (channel) void db.removeChannel(channel);
    };
  }, [router,fixture]);
  return null;
}
