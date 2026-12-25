/** Keeps a copy of the game on the device, and says when a newer version is ready. */

/** `ready` gets a function that switches to the newer version, which reloads the page. */
export async function keepOnDevice(ready: (update: () => void) => void): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register('sw.js');
    const look = () => {
      const { waiting } = registration;
      // Without a controller this is the very first visit, so there is nothing older to replace.
      if (!waiting || !navigator.serviceWorker.controller) return;
      ready(() => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        waiting.postMessage('update');
      });
    };
    const follow = () => registration.installing?.addEventListener('statechange', look);
    registration.addEventListener('updatefound', follow);
    follow();
    look();
    // An installed game can stay open for days, so coming back to it also looks for a new version.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  } catch {
    // Private windows and some browsers refuse. The game then simply needs a connection to open.
  }
}
