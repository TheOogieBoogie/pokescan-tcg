import { useCallback, useEffect, useRef, useState } from 'react';
import {
  checkGitHubReleaseUpdate,
  downloadAndInstallGitHubApk,
  getInstalledNativeVersion,
  GITHUB_RELEASES_URL,
  openReleasesPage,
  type GitHubReleaseCheckResult,
} from '../services/githubUpdater';
import {
  applyAppUpdate,
  checkRemoteVersion,
  CURRENT_APP_VERSION,
  isNativeCapacitorApp,
  registerServiceWorker,
} from '../services/pwaUpdate';

const CHECK_INTERVAL_MS = 1000 * 60 * 30; // 30 minutes

export interface AppUpdateState {
  currentVersion: string;
  updateAvailable: boolean;
  latestVersion: string | null;
  releasePageUrl: string;
  bannerDismissed: boolean;
  checking: boolean;
  downloading: boolean;
  downloadPercent: number;
  permissionRequired: boolean;
  authRequired: boolean;
  errorMessage: string | null;
  lastCheckedAt: string | null;
  checkForUpdate: (overrideToken?: string) => Promise<boolean>;
  applyUpdate: () => Promise<void>;
  openReleases: () => Promise<void>;
  dismissBanner: () => void;
}

export function useAppUpdate(githubToken = ''): AppUpdateState {
  const [currentVersion, setCurrentVersion] = useState(CURRENT_APP_VERSION);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [releasePageUrl, setReleasePageUrl] = useState(GITHUB_RELEASES_URL);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState(0);
  const [permissionRequired, setPermissionRequired] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const githubTokenRef = useRef(githubToken);
  githubTokenRef.current = githubToken;

  const lastReleaseRef = useRef<GitHubReleaseCheckResult | null>(null);

  useEffect(() => {
    if (!isNativeCapacitorApp()) return;
    void getInstalledNativeVersion().then((info) => {
      if (info.versionName) {
        setCurrentVersion(info.versionName);
      }
    });
  }, []);

  const checkForUpdate = useCallback(
    async (overrideToken?: string): Promise<boolean> => {
      setChecking(true);
      setErrorMessage(null);
      try {
        if (isNativeCapacitorApp()) {
          const token =
            overrideToken !== undefined ? overrideToken : githubTokenRef.current;
          const result = await checkGitHubReleaseUpdate(token);
          lastReleaseRef.current = result;
          setCurrentVersion(result.installedVersion);
          setReleasePageUrl(result.releasePageUrl);
          setAuthRequired(result.authRequired);
          setErrorMessage(result.error);
          setLastCheckedAt(new Date().toISOString());

          if (result.latestVersion) {
            setLatestVersion(result.latestVersion);
          }

          if (result.hasUpdate) {
            setUpdateAvailable(true);
            setBannerDismissed(false);
            return true;
          }
          setUpdateAvailable(false);
          return false;
        }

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
    },
    []
  );

  useEffect(() => {
    void registerServiceWorker(() => {
      setUpdateAvailable(true);
      setBannerDismissed(false);
    });

    // Check shortly after startup
    const startupTimer = window.setTimeout(() => {
      void checkForUpdate();
    }, 3000);

    // Check whenever the app comes back to the foreground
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
    if (!isNativeCapacitorApp()) {
      await applyAppUpdate();
      return;
    }

    if (downloading) return;
    setErrorMessage(null);
    setPermissionRequired(false);

    // Ensure we have latest release metadata
    let releaseInfo = lastReleaseRef.current;
    if (!releaseInfo?.apkDownloadUrl && !releaseInfo?.apkApiUrl) {
      await checkForUpdate();
      releaseInfo = lastReleaseRef.current;
    }
    if (!releaseInfo || (!releaseInfo.apkDownloadUrl && !releaseInfo.apkApiUrl)) {
      setErrorMessage('Could not find APK download link on GitHub Releases.');
      return;
    }

    setDownloading(true);
    setDownloadPercent(0);
    try {
      const res = await downloadAndInstallGitHubApk(
        releaseInfo,
        githubTokenRef.current,
        (pct) => setDownloadPercent(pct)
      );
      if (res.status === 'permission_required') {
        setPermissionRequired(true);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to download APK update.'
      );
    } finally {
      setDownloading(false);
    }
  }, [downloading, checkForUpdate]);

  const openReleases = useCallback(async () => {
    await openReleasesPage(releasePageUrl);
  }, [releasePageUrl]);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  return {
    currentVersion,
    updateAvailable,
    latestVersion,
    releasePageUrl,
    bannerDismissed,
    checking,
    downloading,
    downloadPercent,
    permissionRequired,
    authRequired,
    errorMessage,
    lastCheckedAt,
    checkForUpdate,
    applyUpdate,
    openReleases,
    dismissBanner,
  };
}
