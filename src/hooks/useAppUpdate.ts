import { useCallback, useEffect, useState } from 'react';
import {
  applyAppUpdate,
  checkRemoteVersion,
  CURRENT_APP_VERSION,
  registerServiceWorker,
} from '../services/pwaUpdate';

const CHECK_INTERVAL_MS = 1000 * 60 * 30; // 30 minutes

export interface AppUpdateState {
  currentVersion: string;
  updateAvailable: boolean;
  latestVersion: string | null;
  bannerDismissed: boolean;
  checking: boolean;
  lastCheckedAt: string | null;
  checkForUpdate: () => Promise<boolean>;
  applyUpdate: () => Promise<void>;
  dismissBanner: () => void;
}

export function useAppUpdate(): AppUpdateState {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const checkForUpdate = useCallback(async (): Promise<boolean> => {
    setChecking(true);
    try {
      const { hasUpdate, latestVersion: remote } = await checkRemoteVersion();
      setLastCheckedAt(new Date().toISOString());
      if (hasUpdate) {
        setUpdateAvailable(true);
        setBannerDismissed(false);
        if (remote && remote !== 'new-sw') {
          setLatestVersion(remote);
        }
      }
      return hasUpdate;
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void registerServiceWorker(() => {
      setUpdateAvailable(true);
      setBannerDismissed(false);
    });

    // Check shortly after startup
    const startupTimer = window.setTimeout(() => {
      void checkForUpdate();
    }, 3000);

    // Check whenever the PWA comes back to the foreground (vital for iOS Home Screen apps)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Periodic check while open
    const interval = window.setInterval(() => {
      void checkForUpdate();
    }, CHECK_INTERVAL_MS);

    return () => {
      window.clearTimeout(startupTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(interval);
    };
  }, [checkForUpdate]);

  const applyUpdate = useCallback(async () => {
    await applyAppUpdate();
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  return {
    currentVersion: CURRENT_APP_VERSION,
    updateAvailable,
    latestVersion,
    bannerDismissed,
    checking,
    lastCheckedAt,
    checkForUpdate,
    applyUpdate,
    dismissBanner,
  };
}
