// Polka service worker: shows push alerts and opens the right page on tap.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    d = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(d.title || "Polka", {
      body: d.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      image: d.image || undefined,
      tag: d.tag || undefined,
      data: { url: d.url || "/", campaignId: d.campaignId || null },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url, campaignId } = event.notification.data || {};
  const target = new URL(url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      if (campaignId) {
        fetch("/api/public/push-click", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: campaignId }),
        }).catch(() => {});
      }
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) {
        if (w.url === target && "focus" in w) return w.focus();
      }
      return self.clients.openWindow(target);
    })(),
  );
});
