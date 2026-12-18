# PokéScan TCG

A mobile-first, kid-friendly Progressive Web App (PWA) and standalone Android APK where scanning retail product barcodes earns 5-card digital Pokémon TCG booster packs to rip open and organize in a personal 3×3 card binder.

## Local Development

```bash
npm install
npm run dev
```

*(On Windows PowerShell with restricted script policy, use `npm.cmd` and `npx.cmd`.)*

Card data and high-resolution artwork are powered by the free, open-source **[TCGdex API v2](https://www.tcgdex.dev/)** (`api.tcgdex.net` / `assets.tcgdex.net`) — **no API key is required**. Hold the gear icon for 1.5 seconds to open **Parent Tools** (Simulate Scan, Kid/Classic odds, Refresh Card Pool, JSON Backup/Restore, and Reset).

## Standalone Android APK (Auto-Built on GitHub Actions)

Every push to `main` automatically runs `.github/workflows/build-android-apk.yml` to build a signed, self-contained **`PokeScan-TCG.apk`** and attach it to the rolling **`latest`** GitHub Release (and workflow artifacts).

- Signed with a persistent keystore stored in GitHub Actions Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) and an auto-incrementing `versionCode`, so installing a newer APK upgrades in place without erasing her binder.
- Includes native Android `CAMERA` permission for live rear-camera barcode scanning.

## Optional: Cloudflare Pages Hosting (Web PWA + Over-the-Air Updates)

1. Open the Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select this private repository (`pokescan-tcg`).
3. Set **Build command:** `npm run build` and **Build output directory:** `dist`.
4. Deploy. `public/_headers` ensures `/sw.js` and `/version.json` are never cached stale, so installed Web PWAs automatically detect new deploys on `git push` and update in place without losing any cards.
