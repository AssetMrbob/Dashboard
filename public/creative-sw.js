/* No fetch handler/cache: authenticated dashboard content stays network-only. */
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
function safeTarget(value) {
  try {
    const target = new URL(typeof value === "string" ? value : "/", self.location.origin);
    if (target.origin === self.location.origin && (target.pathname === "/" || target.pathname.startsWith("/preview-dashboard/"))) return target.href;
  } catch {}
  return self.location.origin + "/";
}
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  const title = typeof data.title === "string" ? data.title.slice(0, 100) : "Creative Dashboard";
  const body = typeof data.body === "string" ? data.body.slice(0, 220) : "Ada aktivitas baru. Buka dashboard untuk melihat detail.";
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: "/pwa-icon.png", tag: typeof data.id === "string" ? data.id.slice(0, 100) : "creative-update",
    data: { url: safeTarget(data.url) }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = safeTarget(event.notification.data?.url);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin) {
        try { await client.navigate(target); await client.focus(); return; } catch {}
      }
    }
    await self.clients.openWindow(target);
  })());
});
