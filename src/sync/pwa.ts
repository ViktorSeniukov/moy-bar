/** Регистрация service worker (vite-plugin-pwa). Не в iframe и только по https или на localhost. */
export function pwaAllowed(): boolean {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    if (window.top !== window) return false;
  } catch {
    return false;
  }
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  return location.protocol === 'https:' || (location.protocol === 'http:' && local);
}

let registered = false;

export function registerPwa(): void {
  if (registered || !pwaAllowed()) return;
  registered = true;
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      registerSW({ immediate: true });
    })
    .catch((e: unknown) => console.error('PWA:', e));
}
