"use client";

/**
 * Daftarkan perangkat ini ke Web Push secara otomatis (sekali klik "Nyalakan notifikasi"),
 * supaya notifikasi tetap muncul walau tab dashboard ditutup. Aman dipanggil berulang:
 * perangkat yang sudah terdaftar tidak didaftarkan ulang.
 */
const ALL = ["QC", "Booking", "To-do", "Laporan", "Request", "KPI", "Konten", "Lainnya"];

function vapidBytes(key: string) {
  const s = key.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s.padEnd(Math.ceil(s.length / 4) * 4, "=")), (x) => x.charCodeAt(0));
}
async function api(payload: Record<string, unknown>) {
  const res = await fetch("/api/device-push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Web Push belum tersedia.");
  return data as { enabled?: boolean; registered?: boolean; publicKey?: string };
}

export async function ensurePushRegistered(): Promise<boolean> {
  try {
    if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window)) return false;
    if (Notification.permission !== "granted" || !window.isSecureContext) return false;
    await navigator.serviceWorker.register("/creative-sw.js", { scope: "/", updateViaCache: "none" });
    const reg = await navigator.serviceWorker.ready;
    if (!reg.pushManager) return false;
    let sub = await reg.pushManager.getSubscription();
    const status = await api({ action: "status", endpoint: sub?.endpoint });
    if (!status.enabled || !status.publicKey) return false;
    if (sub && status.registered) return true;
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapidBytes(status.publicKey) });
    await api({ action: "register", subscription: sub.toJSON(), categories: ALL, showDetails: true });
    return true;
  } catch {
    return false;
  }
}
