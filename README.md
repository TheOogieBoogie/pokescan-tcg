# PokéScan TCG

A mobile-first, kid-friendly Progressive Web App (PWA) and standalone Android APK where scanning retail product barcodes earns 5-card digital Pokémon TCG booster packs to rip open and organize in a personal 3×3 card binder.

## Highlights & Features

- **Live Barcode Scanner & Quality-of-Life:** Supports UPC-A/E, EAN-13/8, and Code 128 with a centered targeting reticle, rear-camera **Flashlight / Torch** toggle, manual barcode entry, optional **Item Tags** (`🥣 Cereal`, `🍪 Snack`, `🧸 Toy`, `🥤 Drink`, `📚 Book`, or custom labels) saved in card pull history, and gentle **haptic feedback**.
- **Large ~520-Card Cache & Anti-Repeat Drawing:** Powered by the free, open-source **[TCGdex API v2](https://www.tcgdex.dev/)** (`api.tcgdex.net` / `assets.tcgdex.net`) with **no API key required**. Uses two-phase progressive background caching (~520 cards across all rarity tiers), automatic background replenishment every 15 packs, and anti-repeat weighting to minimize duplicates on heavy-play days.
- **Pick-a-Pack Foil Selector & Rare God Packs:** Choose 1 of 3 foil pack themes before swiping across the tear line, with a rare **God Pack** surprise (all 5 cards are Holos/Hits with rainbow confetti and fanfare).
- **Interactive 3×3 Binder, Favorites & Buddy Pokémon:** Swipeable 3×3 binder sleeves, interactive 3D tilt-and-foil Card Inspector, **Favorites ❤️** filter, and a **Buddy Pokémon ⭐** displayed on the Scan screen.
- **Duplicate Trade-Up Fusion:** Turn any 5 extra duplicate copies (always keeping at least 1 copy of every card) into a boosted **Mystery Fusion Pack**.
- **Play Hub — Daily Missions, Streaks, Trophy Case & Binder Quiz:**
  - **Daily Scavenger Missions & Streaks:** 3 daily goals awarding Crown Gold Bonus Packs plus a daily scan streak tracker.
  - **Binder Quiz:** *"Who's That Pokémon?"* (cropped mystery card art) and *"Higher HP?"* mini-games using cards from her own Binder, awarding a daily Bonus Pack at a 5-answer streak.
  - **Trophy Case:** 13 unlockable collector badges with progress bars and unlock notifications.
- **Parent Tools (Hold Gear 1.5s):** Simulate Scan, Kid Mode (Lucky) vs. Classic pull odds, Sound & Haptics toggles, Refresh Card Pool, In-App Updates, full JSON Backup/Restore, and Collection Reset.

## Local Development

```bash
npm install
npm run dev
```

*(On Windows PowerShell with restricted script policy, use `npm.cmd` and `npx.cmd`.)*

To build and verify TypeScript + Vite production bundle:

```bash
npm run build
```

## Standalone Android APK & In-App GitHub Updater

Every push to `main` automatically runs [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml) to build a signed, self-contained **`PokeScan-TCG.apk`** and attach it to the rolling **`latest`** GitHub Release (and workflow artifacts).

- **Persistent Signing:** Signed with a persistent keystore stored in GitHub Actions Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) and an auto-incrementing `versionCode`, so installing a newer APK upgrades in place without erasing her binder or scanned barcodes.
- **Native In-App GitHub Releases Updater:** Includes a built-in Capacitor Android plugin (`AppUpdaterPlugin`) that checks the `latest` GitHub Release automatically on launch/resume (and on-demand in **Parent Tools → App Updates**), downloads `PokeScan-TCG.apk` with live progress, and launches Android's native in-place installer via `FileProvider`.
  - **Public repos:** Works out of the box with zero configuration.
  - **Private repos:** Paste a fine-grained GitHub personal access token with **`Contents: Read-only`** permission in **Parent Tools → App Updates → Private Repo Token** (stored only on that device, never exported in JSON backups), or tap **Open GitHub Releases** to download in the browser.
- **Android Permissions:** Requests `INTERNET`, `CAMERA` (rear barcode scanning), and `REQUEST_INSTALL_PACKAGES` (in-app APK updates).

## Optional: Cloudflare Pages Hosting (Web PWA + Over-the-Air Updates)

1. Open the Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select this repository (`pokescan-tcg`).
3. Set **Build command:** `npm run build` and **Build output directory:** `dist`.
4. Deploy. `public/_headers` ensures `/sw.js` and `/version.json` are never cached stale, so installed Web PWAs automatically detect new deploys on `git push` and update in place without losing any cards.
