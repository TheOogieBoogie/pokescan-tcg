package com.pokescantcg.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private static final int MAX_REDIRECTS = 6;
    private static final int CONNECT_TIMEOUT_MS = 15000;
    private static final int READ_TIMEOUT_MS = 30000;
    private static final long MIN_VALID_APK_BYTES = 100_000L;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            Context context = getContext();
            PackageInfo info = getPackageInfoCompat(context);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;

            JSObject result = new JSObject();
            result.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            result.put("versionCode", versionCode);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Unable to read installed app version: " + e.getMessage());
        }
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        final String downloadUrl = call.getString("url");
        if (downloadUrl == null || downloadUrl.trim().isEmpty()) {
            call.reject("Missing APK download URL.");
            return;
        }

        final String rawVersion = call.getString("version", "latest");
        final String safeVersion = rawVersion.replaceAll("[^a-zA-Z0-9._-]", "_");
        final String authToken = call.getString("authToken", "");
        final boolean useOctetStream = Boolean.TRUE.equals(call.getBoolean("useOctetStream", false));

        executor.execute(() -> {
            Context context = getContext();
            File cacheDir = context.getCacheDir();
            File apkFile = new File(cacheDir, "pokescan-update-" + safeVersion + ".apk");

            try {
                // Skip re-downloading if this exact version APK is already cached cleanly
                if (!apkFile.exists() || apkFile.length() < MIN_VALID_APK_BYTES) {
                    cleanupOldApks(cacheDir, apkFile.getName());
                    File tmpFile = new File(cacheDir, apkFile.getName() + ".tmp");
                    if (tmpFile.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        tmpFile.delete();
                    }

                    downloadWithRedirects(downloadUrl, authToken, useOctetStream, tmpFile);

                    if (tmpFile.length() < MIN_VALID_APK_BYTES) {
                        //noinspection ResultOfMethodCallIgnored
                        tmpFile.delete();
                        call.reject("Downloaded file was unexpectedly small.");
                        return;
                    }
                    if (apkFile.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        apkFile.delete();
                    }
                    if (!tmpFile.renameTo(apkFile)) {
                        call.reject("Failed to finalize downloaded APK file.");
                        return;
                    }
                } else {
                    emitProgress(100, apkFile.length(), apkFile.length());
                }

                // Android 8+ requires explicit "Install unknown apps" permission per app
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !context.getPackageManager().canRequestPackageInstalls()) {
                    Intent settingsIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + context.getPackageName())
                    );
                    settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(settingsIntent);

                    JSObject res = new JSObject();
                    res.put("status", "permission_required");
                    call.resolve(res);
                    return;
                }

                launchApkInstaller(context, apkFile);
                JSObject res = new JSObject();
                res.put("status", "installing");
                call.resolve(res);
            } catch (Exception e) {
                call.reject("Update download failed: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.trim().isEmpty()) {
            call.reject("Missing URL.");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to open URL: " + e.getMessage());
        }
    }

    @SuppressWarnings("deprecation")
    private PackageInfo getPackageInfoCompat(Context context) throws PackageManager.NameNotFoundException {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return context.getPackageManager().getPackageInfo(
                context.getPackageName(),
                PackageManager.PackageInfoFlags.of(0)
            );
        }
        return context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
    }

    private void cleanupOldApks(File cacheDir, String keepName) {
        File[] files = cacheDir.listFiles();
        if (files == null) return;
        for (File file : files) {
            String name = file.getName();
            if (name.startsWith("pokescan-update-") && !name.equals(keepName)) {
                //noinspection ResultOfMethodCallIgnored
                file.delete();
            }
        }
    }

    private void downloadWithRedirects(
        String initialUrl,
        String authToken,
        boolean useOctetStream,
        File destination
    ) throws IOException {
        String currentUrl = initialUrl;
        HttpURLConnection conn = null;

        try {
            for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
                URL url = new URL(currentUrl);
                conn = (HttpURLConnection) url.openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
                conn.setReadTimeout(READ_TIMEOUT_MS);
                conn.setRequestProperty("User-Agent", "PokeScan-TCG-Android");

                String host = url.getHost() != null ? url.getHost().toLowerCase() : "";
                boolean isGitHubHost = host.equals("github.com") || host.endsWith(".github.com");

                // Only send GitHub auth/Accept headers to github.com / api.github.com;
                // strip them on redirects to signed blob storage (objects.githubusercontent.com / S3).
                if (isGitHubHost) {
                    if (authToken != null && !authToken.trim().isEmpty()) {
                        conn.setRequestProperty("Authorization", "Bearer " + authToken.trim());
                    }
                    if (useOctetStream) {
                        conn.setRequestProperty("Accept", "application/octet-stream");
                    }
                }

                int code = conn.getResponseCode();
                if (code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                    String location = conn.getHeaderField("Location");
                    conn.disconnect();
                    conn = null;
                    if (location == null || location.trim().isEmpty()) {
                        throw new IOException("Redirect missing Location header.");
                    }
                    currentUrl = new URL(url, location).toString();
                    continue;
                }

                if (code < 200 || code >= 300) {
                    throw new IOException("HTTP " + code + " downloading APK.");
                }

                long totalBytes = conn.getContentLengthLong();
                long downloaded = 0L;
                int lastPercent = -1;
                long lastEmitMs = 0L;

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(destination)) {
                    byte[] buffer = new byte[16 * 1024];
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloaded += read;

                        int percent = totalBytes > 0
                            ? (int) Math.min(100L, (downloaded * 100L) / totalBytes)
                            : 0;
                        long now = System.currentTimeMillis();
                        if (percent >= lastPercent + 2 || now - lastEmitMs >= 150L) {
                            lastPercent = percent;
                            lastEmitMs = now;
                            emitProgress(percent, downloaded, totalBytes);
                        }
                    }
                    out.flush();
                }

                emitProgress(100, downloaded, totalBytes > 0 ? totalBytes : downloaded);
                return;
            }
            throw new IOException("Too many HTTP redirects while downloading APK.");
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private void emitProgress(int percent, long downloadedBytes, long totalBytes) {
        JSObject payload = new JSObject();
        payload.put("percent", percent);
        payload.put("downloadedBytes", downloadedBytes);
        payload.put("totalBytes", totalBytes);
        notifyListeners("downloadProgress", payload);
    }

    private void launchApkInstaller(Context context, File apkFile) {
        Uri apkUri = FileProvider.getUriForFile(
            context,
            context.getPackageName() + ".fileprovider",
            apkFile
        );
        Intent installIntent = new Intent(Intent.ACTION_VIEW);
        installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
        installIntent.addFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION
        );
        context.startActivity(installIntent);
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        executor.shutdownNow();
    }
}
