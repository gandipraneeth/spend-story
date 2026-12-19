# Google Play listing prep — Spend Story

> Prepared for a Trusted Web Activity (TWA) release of the Spend Story PWA.
> Live at https://gandipraneeth.github.io/spend-story/ (GitHub Pages).

## App title (≤30 chars)

`Spend Story: Expense Journal` (28 chars)

## Short description (≤80 chars)

`Your week in money, told as a story. Private, offline expense journal.` (71 chars)

## Full description (≤4000 chars)

Most expense trackers hand you a spreadsheet. Spend Story hands you a story.

Add what you spent, and Spend Story turns your week into plain, kind sentences: your biggest spending theme, your biggest day, and how this week compares with last week. No judgment — just a clearer picture of your money.

**A story, not a spreadsheet**
• Weekly insight sentences generated from your real entries
• Smart auto-categories — type "Morning coffee" and it files itself under Food
• A 7-day spending chart and a category donut, drawn right on your device
• One-tap sample week so you can see the story come alive

**Save without willpower**
The round-up simulator shows what rounding every purchase up to the nearest 1, 5, or 10 would have quietly saved you this week and this month. Small change, real habit.

**Yours, and only yours**
• No accounts, no bank connections, no ads, no tracking
• Your expenses live only on your device and the app works fully offline
• Export your data to CSV anytime
• Works in $, ₹, and €

Spend Story is a journal, not a bank: it never connects to financial institutions and never moves money. It's simply a gentle way to notice where your money goes — and where a little of it could stay.

## Category & tags

- Category: **Finance**
- Tags: expense tracker, budget, money journal, savings, personal finance

## Content rating questionnaire (expected answers)

- Violence, sexual content, profanity, gambling, controlled substances: **None**
- User-generated content / user interaction: **None** (no accounts, no sharing)
- Shares location: **No**
- Digital purchases: **No**
- Expected rating: **Everyone**

## Data safety form (expected answers)

- Does your app collect or share any of the required user data types? **No**
- Data collected: **None** — expenses/settings are stored only in on-device `localStorage` and never transmitted; CSV export writes a file on the user's device at their request
- Data shared: **None**
- Encryption in transit: N/A (no data leaves the device); the web app itself is served over HTTPS
- Users can request data deletion: **Yes, in-app ("Clear all") or by clearing site/app storage** (no server-side data exists)

## Target audience

- Target age group: **18+**
- Appeals to children: **No**

## Privacy policy URL

`https://gandipraneeth.github.io/spend-story/privacy.html`

## TWA packaging notes

1. Deploy the PWA to GitHub Pages (HTTPS) and confirm the manifest + service worker pass Chrome's installability checks.
2. Generate the Android package with Bubblewrap (`bubblewrap init --manifest https://gandipraneeth.github.io/spend-story/manifest.webmanifest`) or PWABuilder.
3. Publish the generated `assetlinks.json` at `https://<host>/.well-known/assetlinks.json` with the release signing key fingerprint (Digital Asset Links) so the TWA opens without a browser bar.
4. Assets in this folder: `icon-512.png` (store icon), `feature-graphic.png` (1024×500), `screenshots/` (phone screenshots).
5. A Google Play developer account ($25 one-time) is required to submit.
6. Note: as a Finance-category app that does not provide financial services, no additional financial-services declaration should apply; keep the store copy clear that it is a journal/simulator, not a bank or payment service.
