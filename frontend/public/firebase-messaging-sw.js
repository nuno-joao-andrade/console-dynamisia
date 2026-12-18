// Root-scoped Firebase Cloud Messaging service worker (`TEC-PUSH-1`)
self.addEventListener('push', (event) => {
  const payload = event.data ? event.data.json() : { title: 'Dynamisia', body: 'New update available.' };
  event.waitUntil(
    self.registration.showNotification(payload.title || 'Dynamisia', {
      body: payload.body || '',
      data: { deep_link: payload.deep_link || '/app' },
    })
  );
});
