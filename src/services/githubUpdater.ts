import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { CURRENT_APP_VERSION, isNativeCapacitorApp } from './pwaUpdate';

const DEFAULT_GITHUB_REPO = 'TheOogieBoogie/pokescan-tcg';

export const GITHUB_REPO: string =
  (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim() ||
  DEFAULT_GITHUB_REPO;

export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO}/releases/tag/latest`;

interface AppVersionResult {
  versionName: string;
  versionCode: number;
}

interface DownloadProgressEvent {
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

interface DownloadInstallResult {
  status: 'installing' | 'permission_required';
}

interface AppUpdaterPlugin {
  getAppVersion(): Promise<AppVersionResult>;
  downloadAndInstallApk(options: {
    url: string;
    version?: string;
    authToken?: string;
    useOctetStream?: boolean;
  }): Promise<DownloadInstallResult>;
  openExternalUrl(options: { url: string }): Promise<void>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (event: DownloadProgressEvent) => void
  ): Promise<PluginListenerHandle>;
}

const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

interface GitHubAsset {
  name: string;
  url: string;
  browser_download_url: string;
  size: number;
  updated_at?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  assets?: GitHubAsset[];
}

export interface GitHubReleaseCheckResult {
  hasUpdate: boolean;
  installedVersion: string;
  latestVersion: string | null;
  releaseNotes: string | null;
  releasePageUrl: string;
  apkDownloadUrl: string | null;
  apkApiUrl: string | null;
  apkSizeBytes: number | null;
  authRequired: boolean;
  error: string | null;
}

function parseVersionParts(versionStr: string): number[] | null {
  const match = versionStr.match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return [
    Number.parseInt(match[1], 10),
    Number.parseInt(match[2], 10),
    Number.parseInt(match[3], 10),
  ];
}

export function compareVersions(remote: string, current: string): number {
  const r = parseVersionParts(remote);
  const c = parseVersionParts(current);
  if (!r || !c) return 0;
  for (let i = 0; i < 3; i++) {
    if (r[i] !== c[i]) return r[i] > c[i] ? 1 : -1;
  }
  return 0;
}

function extractBuildNumber(release: GitHubReleaseResponse): number | null {
  const fromTitle = release.name?.match(/v?\d+\.\d+\.(\d+)/i);
  if (fromTitle) return Number.parseInt(fromTitle[1], 10);

  const fromBody = release.body?.match(/build\s*#(\d+)/i);
  if (fromBody) return Number.parseInt(fromBody[1], 10);

  return null;
}

function extractVersionString(release: GitHubReleaseResponse): string | null {
  const fromTitle = release.name?.match(/v?(\d+\.\d+\.\d+)/i);
  if (fromTitle) return fromTitle[1];

  const fromTag = release.tag_name?.match(/v?(\d+\.\d+\.\d+)/i);
  if (fromTag) return fromTag[1];

  return null;
}

export async function getInstalledNativeVersion(): Promise<{
  versionName: string;
  versionCode: number | null;
}> {
  if (!isNativeCapacitorApp()) {
    return { versionName: CURRENT_APP_VERSION, versionCode: null };
  }
  try {
    const info = await AppUpdater.getAppVersion();
    return {
      versionName: info.versionName || CURRENT_APP_VERSION,
      versionCode: typeof info.versionCode === 'number' ? info.versionCode : null,
    };
  } catch {
    return { versionName: CURRENT_APP_VERSION, versionCode: null };
  }
}

export async function checkGitHubReleaseUpdate(
  githubToken?: string
): Promise<GitHubReleaseCheckResult> {
  const installed = await getInstalledNativeVersion();
  const cleanToken = githubToken?.trim() || '';

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (cleanToken) {
    headers.Authorization = `Bearer ${cleanToken}`;
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/tags/latest`,
      {
        headers,
        cache: 'no-store',
      }
    );

    if (res.status === 404 || res.status === 401 || res.status === 403) {
      return {
        hasUpdate: false,
        installedVersion: installed.versionName,
        latestVersion: null,
        releaseNotes: null,
        releasePageUrl: GITHUB_RELEASES_URL,
        apkDownloadUrl: null,
        apkApiUrl: null,
        apkSizeBytes: null,
        authRequired: true,
        error: cleanToken
          ? 'GitHub token was rejected or lacks Contents (Read-only) access.'
          : 'Repository is private — add a read-only GitHub token below (or make the repo public) for 1-tap in-app updates.',
      };
    }

    if (!res.ok) {
      return {
        hasUpdate: false,
        installedVersion: installed.versionName,
        latestVersion: null,
        releaseNotes: null,
        releasePageUrl: GITHUB_RELEASES_URL,
        apkDownloadUrl: null,
        apkApiUrl: null,
        apkSizeBytes: null,
        authRequired: false,
        error: `GitHub API returned HTTP ${res.status}.`,
      };
    }

    const release = (await res.json()) as GitHubReleaseResponse;
    const apkAsset = (release.assets || []).find((a) =>
      a.name.toLowerCase().endsWith('.apk')
    );

    const latestVersion = extractVersionString(release);
    const remoteBuildCode = extractBuildNumber(release);
    const releasePageUrl = release.html_url || GITHUB_RELEASES_URL;

    let hasUpdate = false;
    if (apkAsset) {
      if (
        installed.versionCode !== null &&
        installed.versionCode > 1 &&
        remoteBuildCode !== null
      ) {
        hasUpdate = remoteBuildCode > installed.versionCode;
      } else if (latestVersion) {
        hasUpdate = compareVersions(latestVersion, installed.versionName) > 0;
      }
    }

    return {
      hasUpdate,
      installedVersion: installed.versionName,
      latestVersion,
      releaseNotes: release.body ?? null,
      releasePageUrl,
      apkDownloadUrl: apkAsset?.browser_download_url ?? null,
      apkApiUrl: apkAsset?.url ?? null,
      apkSizeBytes: apkAsset?.size ?? null,
      authRequired: false,
      error: apkAsset ? null : 'Latest GitHub release has no APK asset yet.',
    };
  } catch (err) {
    return {
      hasUpdate: false,
      installedVersion: installed.versionName,
      latestVersion: null,
      releaseNotes: null,
      releasePageUrl: GITHUB_RELEASES_URL,
      apkDownloadUrl: null,
      apkApiUrl: null,
      apkSizeBytes: null,
      authRequired: false,
      error:
        err instanceof Error
          ? `Could not reach GitHub: ${err.message}`
          : 'Could not reach GitHub to check for updates.',
    };
  }
}

export async function downloadAndInstallGitHubApk(
  info: Pick<
    GitHubReleaseCheckResult,
    'apkDownloadUrl' | 'apkApiUrl' | 'latestVersion'
  >,
  githubToken: string,
  onProgress: (percent: number) => void
): Promise<DownloadInstallResult> {
  const cleanToken = githubToken.trim();
  const useApiAsset = Boolean(cleanToken && info.apkApiUrl);
  const url = useApiAsset ? info.apkApiUrl : info.apkDownloadUrl;

  if (!url) {
    throw new Error('No APK download URL available for this release.');
  }

  let handle: PluginListenerHandle | null = null;
  try {
    handle = await AppUpdater.addListener('downloadProgress', (ev) => {
      onProgress(Math.max(0, Math.min(100, Math.round(ev.percent))));
    });

    return await AppUpdater.downloadAndInstallApk({
      url,
      version: info.latestVersion || 'latest',
      authToken: cleanToken || undefined,
      useOctetStream: useApiAsset,
    });
  } finally {
    if (handle) {
      await handle.remove().catch(() => undefined);
    }
  }
}

export async function openReleasesPage(url = GITHUB_RELEASES_URL): Promise<void> {
  if (isNativeCapacitorApp()) {
    try {
      await AppUpdater.openExternalUrl({ url });
      return;
    } catch {
      // Fallback to browser open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
