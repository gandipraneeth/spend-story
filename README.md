<div align="center">

<img src="./assets/banner.svg" alt="Spend Story — Your week in money, told as a story" width="100%" />

# Spend Story

### Your week in money, told as a story.

![License](https://img.shields.io/badge/license-MIT-2DD4BF?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![No dependencies](https://img.shields.io/badge/dependencies-none-818CF8?style=for-the-badge)
![Works offline](https://img.shields.io/badge/works-offline-38BDF8?style=for-the-badge)

</div>

---

Most expense trackers hand you a spreadsheet. **Spend Story** hands you a story: what your week of spending actually looked like, in plain sentences — plus a gentle look at what you could have saved by rounding every purchase up.

It is a pure static web app. No build step, no accounts, no servers, no external libraries, fonts, or CDNs. Your data lives in your browser's `localStorage` and never leaves your device.

## ✨ Features

- 📖 **A weekly money story** — insight sentences generated from your real data: your biggest spending theme, your biggest day, and how this week compares with last week
- 🏷️ **Smart auto-categories** — type "Morning coffee" and it files itself under Food; override anytime with the category picker
- 📊 **Hand-drawn charts** — a 7-day spending bar chart and a category donut, drawn directly on `<canvas>` with zero chart libraries
- 🪙 **Round-up savings simulator** — see what rounding every purchase up to the nearest 1, 5, or 10 would have saved this week and this month
- 💱 **Three currencies** — $, ₹, and €, remembered between visits
- 🧪 **Sample week** — one click loads a realistic week so you can see the story come alive
- ⬇️ **CSV export** — download your expenses anytime
- 🔒 **Private by design** — everything runs locally and works offline

## 🗣️ Example insights

Load the sample week and Spend Story might tell you:

> - You spent $258.93 across 14 purchases in the last 7 days.
> - Food was your biggest theme this week at $75.30 — about 29% of your spending.
> - Tue was your biggest spending day at $72.75.
> - Rounding every purchase up to the nearest $5.00 would have quietly saved $31.07 this week.
> - That is $81.98 (46%) more than the previous week — worth a gentle look.

## 🚀 How to run

**▶️ Try it live: [gandipraneeth.github.io/spend-story](https://gandipraneeth.github.io/spend-story/)**

No installation needed. Either:

1. **Open it directly** — open `index.html` in any modern browser, or
2. **Serve it locally** (recommended):

   ```bash
   npx serve .
   # or
   python3 -m http.server 8000
   ```

   Then visit the local address it prints.

## 📲 Install as an app (PWA)

Spend Story is a Progressive Web App. When it's served over HTTPS (for example from GitHub Pages):

- **Android / Chrome:** tap **Install app** in the header (or the browser's install prompt) to add it to your home screen. It opens full-screen and works offline.
- **iPhone / Safari:** tap Share → **Add to Home Screen**.
- A service worker (`sw.js`) caches the app shell, so after the first visit the app loads instantly with no connection — your expenses stay on your device either way.

### Google Play (Trusted Web Activity)

The PWA is packaged for Google Play as a Trusted Web Activity (TWA). Store copy, icons, a feature graphic, and screenshots live in [`store/`](./store/listing.md). In short: deploy to GitHub Pages, generate the Android package with Bubblewrap or PWABuilder, publish `assetlinks.json` for Digital Asset Links, and submit with the listing in `store/listing.md`.

Privacy: see [privacy.html](./privacy.html) — no accounts, no bank connections, no tracking; data stays on your device.

## 🌐 Compatibility

Spend Story is built to work on all phone models and web browsers:

- **Supported browsers:** Chrome, Edge, Firefox, Safari (iOS and macOS), and Samsung Internet — current and recent versions. No external fonts, libraries, or network requests are needed, so it also works fully offline after the first load.
- **Responsive range:** fluid layouts from small phones (320px wide) through tablets to large desktops, in portrait and landscape. Tap targets are at least 44px, inputs use 16px text so iOS Safari does not auto-zoom, and the layout respects notched-device safe areas.
- **Charts** are drawn on `<canvas>` with device-pixel-ratio scaling and redraw on resize/orientation change, with labels that adapt to narrow screens.
- **Install on iPhone/iPad:** open the app in Safari, tap **Share**, then **Add to Home Screen**. The app shows this hint automatically on iOS, where there is no install prompt. On Android/Chrome, use the **Install app** button or the browser's install prompt.

## 🧪 Tests

The core logic (categorization, weekly totals, round-ups, insights, CSV) is covered by Node's built-in test runner:

```bash
node --test
```

## 🗂️ Project structure

```
spend-story/
├── index.html          # page structure
├── styles.css          # dark, responsive UI (system fonts only)
├── core.js             # pure logic — categories, totals, insights, CSV (browser + Node)
├── app.js              # UI wiring and hand-drawn canvas charts
├── manifest.webmanifest # PWA install metadata
├── sw.js               # offline service worker (network-first pages, stale-while-revalidate assets)
├── scripts/
│   └── stamp-sw.mjs    # stamps the SW cache version from a content hash (run after app changes)
├── privacy.html        # privacy policy (also the Play Store privacy URL)
├── icons/              # PWA icons (192/512/maskable/apple-touch)
├── test/
│   └── core.test.js    # node:test suite for core.js
├── store/              # Google Play listing copy, feature graphic, screenshots
└── assets/
    └── banner.svg      # project banner
```

## 💡 Why I built this

Money tools often make people feel judged by numbers. Spend Story tries the opposite: a short, kind story about your week, and one small, painless savings idea — rounding up — that adds up without willpower.

## 📄 License

MIT — see [LICENSE](./LICENSE). Built from scratch; all code and artwork are original.

Built by [Praneeth Gandi](https://github.com/gandipraneeth).
