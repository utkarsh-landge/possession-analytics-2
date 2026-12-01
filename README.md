# POSSESSION Analytics 2.0

Local URL: http://127.0.0.1:8910/

This is an independent folder. The original Firebase dashboard and game repository remain unchanged. Analytics 2.0 publishes to its own GitHub Pages repository and URL. Analytics 1.0 stays at https://possession-analytics.web.app/.

## Open

On this Mac, double-click **Open Dashboard.command**. The launcher uses the installed Node.js 24 runtime. Keep its Terminal window open while using the local dashboard.

For another computer, install Node.js 24.12 or later, then run:

```sh
npm ci
npm start
```

## Beta → Gold rubric review

The default tab follows the supplied 30-point Analytics rubric. Seven fixed Beta-window graphs (B1–B4/S1–S3) support four issues. Each issue includes description, significance, named graph references, exact anonymized survey rows/timestamps, two viable options, implemented choice/reason, merged source links and original before/after images. Graphs open first. Before & after shows one issue at a time, with previous/next controls and click-to-enlarge images. Full rubric evidence, source details and options stay under an explicit disclosure. Live filters are collapsed and show the active selection.

The Beta cohort is deliberately separate from live/history filters: November 10 00:00 PST–November 18 00:00 PST exclusive; 363 session summaries, 658 timing attempts, 664 valid typed ended possessions. Survey: 53 retained, item denominators 50/50/51. Legacy and subsecond records remain to match the GDD figures; no human-only/causal improvement is claimed.

Download `public/beta-evidence.zip` for graph PNGs, unchanged screenshots, source JSON, original survey references and a compact Markdown companion. No original Google Doc or GDD was edited.

To reproduce the fixed calculations: `python3 build-beta-evidence.py`, then `python3 build-evidence-pack.py` to rebuild the visual Markdown review and downloadable ZIP. The frozen source JSON and unchanged image assets are bundled.

## Interface

Simple light/dark themes, saved theme choice, shared stage/date/minimum-duration filters, five tabs, source record paging and timing CSV export. Charts have native hover/focus labels and no external script/font/chart CDN.

13 live/history graphs, plus 7 fixed Beta graphs:

- Overview: attempts by UTC day, outcomes, stage completion, completed-time quartiles.
- Possession: host duration, host choice, forced-ejection rate, first-possession wait.
- Difficulty: attempt-duration buckets, stars, recorded deaths, stage abandonment, named objective reach.

## Saved data

Live capture was verified at **December 1, 2026, 08:03 UTC**: **2,318 sessions and 2,875 timing attempts**. Default filters show 964 sessions, 1,252 attempts and 492 completed timing attempts. Firebase is connected through the local shared listeners; the bundled snapshot can be newer as captures arrive.

Initial saved source: existing GDD evidence export retrieved November 30, 2026. Exact acquisition time was not recorded. Initial snapshot has **2,267 session summaries and 2,863 timing attempts**. Latest initial event: November 30, 2026, 07:50:35 UTC. Original source SHA256: `2353e9ce8e27e85123848986ddfab3e5a174ac8ffef282f45db2c96b0d9539b3`.

Records mix historical builds, test scenes and possible automation. All initial records lack reliable build and player-context IDs. Counts are captures, not verified human players. Default scope is current campaign scenes, excludes legacy Level_01, and uses a visible minimum duration of 1 second. This threshold is reversible and does not identify human play.

Initial saved-export cohort with default filters: 949 session summaries and 1,240 timing attempts, including 489 completed timing attempts. Histogram counts: 331, 330, 306, 147, 119, 7. All 949 selected completion summaries report zero deaths; that flat graph reflects the source. First-possession -1 means missing, not zero. Invalid forced-ejection denominators are excluded and counted under Records → Data checks & source.

## Real-time behavior

The local server uses the official Firebase client with the existing public read rules. No administrator key or database writes are used. One shared listener per collection serves all open local dashboards. Browser updates use server-sent events and preserve filters. The live connection starts while a dashboard is open; Pause live stops it. With no open dashboard, the server stops listening after 30 seconds.

Before connecting, one bounded quota check detects HTTP 429. Quota errors retain the last complete snapshot, persist a cooldown across restarts, and show **Saved data**, not a fake Live status. While the dashboard stays open and live is desired, it retries after the cooldown. Only complete server-backed snapshots of both collections are published. Cache/reconnection events remove the Live status. A timeout also retains saved data. A successful refresh cannot restore or raise the Firebase project's quota.

The local process binds only to 127.0.0.1, checks Host and Origin, serves a fixed file allowlist, and permits no database writes. Do not expose this helper directly as a public server.

## Separate static hosting

```sh
node build-static.cjs
```

Deploy **dist/** to a new, separate host. Static mode supports saved charts, filters and exports; live controls are disabled because the local live helper is absent. The original Firebase project is not a deployment target here. No Firebase Hosting configuration is included.

## Tests

```sh
npm test
```

Covers formulas, UTC groups, bucket boundaries, missing values, denominators, quartiles, deduplication, objective reach, HTML escaping, listener partial/cache/error states, quota retention, persistent cooldown, concurrency, server-sent events and local HTTP restrictions. Synthetic fixtures remain only in tests; production charts use saved or real Firebase records.

## Independent hosted version

Build with `npm ci` and `npm run build:hosted`. Publish the generated `docs/` folder from the separate repository main branch using GitHub Pages. It includes all graphs, the fixed Beta review, screenshots and evidence downloads.

The hosted site has its own browser Firebase reader; no local server is required. Beta review opens without connecting to Firebase. Choosing Overview/Possession/Difficulty/Records enables the live connection. The client uses multi-tab IndexedDB caching, retains a complete saved snapshot during quota/network errors, and honors a persistent retry cooldown. It only reads the existing public collections. No Firebase rules, records, billing, Analytics 1.0 deployment or game repository are changed.

Firestore quotas still apply to the underlying project. The website displays Live only after both collections return server-backed snapshots. Fixed Beta citations remain separate from new captures.
