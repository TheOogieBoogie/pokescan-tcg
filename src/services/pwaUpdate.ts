export interface RemoteVersionInfo {
  version: string;
  builtAt?: string;
}

export const CURRENT_APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0-dev';

export function isNativeCapacitorApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

let swRegistration: ServiceWorkerRegistration | null = null;
let reloadTriggered = false;

export async function registerServiceWorker(
  onUpdateFound: (waitingWorker: ServiceWorker | null) => void
): Promise<ServiceWorkerRegistration | null> {
  if (isNativeCapacitorApp() || !('serviceWorker' in navigator) || import.meta.env.DEV) {
    return null;
  }

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', {
      updateViaCache: 'none',
    });
    swRegistration = reg;

    if (reg.waiting) {
      onUpdateFound(reg.waiting);
    }

    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          onUpdateFound(reg.waiting || installing);
        }
      });
    });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadTriggered) return;
      reloadTriggered = true;
      window.location.reload();
    });

    return reg;
  } catch {
    return null;
  }
}

export async function checkRemoteVersion(): Promise<{
  hasUpdate: boolean;
  latestVersion: string | null;
}> {
  if (isNativeCapacitorApp()) {
    return { hasUpdate: false, latestVersion: CURRENT_APP_VERSION };
  }
  try {
    if (swRegistration) {
      await swRegistration.update().catch(() => undefined);
      if (swRegistration.waiting) {
        return { hasUpdate: true, latestVersion: 'new-sw' };
      }
    }

    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return { hasUpdate: false, latestVersion: null };

    const data = (await res.json()) as RemoteVersionInfo;
    if (data?.version && data.version !== CURRENT_APP_VERSION) {
      return { hasUpdate: true, latestVersion: data.version };
    }
    return { hasUpdate: false, latestVersion: data?.version ?? CURRENT_APP_VERSION };
  } catch {
    return { hasUpdate: false, latestVersion: null };
  }
}

export async function applyAppUpdate(): Promise<void> {
  try {
    if (swRegistration?.waiting) {
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
      // Fallback reload in case controllerchange doesn't fire within 1.5s
      window.setTimeout(() => {
        if (!reloadTriggered) {
          reloadTriggered = true;
          window.location.reload();
        }
      }, 1500);
      return;
    }

    // Clear only shell caches (preserve card image cache & all IndexedDB/localStorage data)
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('pokescan-shell-'))
          .map((key) => caches.delete(key))
      );
    }
  } finally {
    window.location.reload();
  }
}
