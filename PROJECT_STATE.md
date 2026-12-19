# OVERCLOCK — Project State

**Last updated:** 2026-12-18
**Current phase:** Complete — Final Brand Identity, Logo, Favicon Suite & Optimized Glassmorphism Verified

## Project Status

OVERCLOCK (Next.js App Router + React 19 + TypeScript 5 + Tailwind CSS v4) now ships with its definitive aerodynamic **OVERCLOCK Brand Identity** (`OverclockLogo` 4-variant SVG component + standalone `public/brand/*.svg` assets), complete multi-format **Favicon & PWA Icon Suite** (`favicon.svg`, `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon.svg`, `icon-192.png`, `icon-512.png`), and a centralized, performance-conscious **Glassmorphism System** (calibrated 8px/12px blur tiers, dark & light scheme calibration, automatic nested-blur prevention, progressive enhancement & reduced-transparency/motion fallbacks) while preserving 100% of existing themes, To-Do, Brain Dump, Timer, Telemetry, and Music functionality.

- **TypeScript (`npm run typecheck`):** PASS (0 errors)
- **ESLint (`npm run lint`):** PASS (0 errors, 0 warnings)
- **Unit & Integration Tests (`npm run test`):** PASS (26 test files, 116/116 tests passing)
- **Production Build (`npm run build`):** PASS (13/13 routes built — 12 static pages + 1 dynamic API Route Handler `/api/youtube/oembed`)
- **Steady-State CPU Profiling (Chrome CDP, Production Build):** Idle `/session` `0.93%` CPU (`recalcStyleCount: 3`), Idle `/` `1.24%` CPU (`recalcStyleCount: 0`), Active Timer `/session` `1.35%` CPU (`recalcStyleCount: 2`), Active Timer + `/telemetry` `1.99%` CPU (`layoutCount: 0`), Single Active External Embed verified (`spotifyIframesMounted: 1 / youtubeIframesMounted: 0` or vice-versa)
- **Playwright E2E (`tests/e2e/overclock.spec.ts`):** Authored; awaiting local `npx playwright install chromium` to execute browser automation

## Stack

- Next.js 16.5.1 (App Router, Turbopack) + React 19.3.1 + TypeScript 5.9.3
- Tailwind CSS 4.3.5 + CSS Custom Properties (10 F1 constructor themes)
- Lucide React, Chart.js 4.6.3, Zod 4.6.7
- Local fonts: `@fontsource/barlow-condensed`, `@fontsource/ibm-plex-mono`
- Local-first `localStorage` persistence (`oc_*` legacy keys preserved)
- Vitest 3.2.7 + React Testing Library + jsdom + Playwright 1.66.0

## Architecture

- `legacy/overclock_exams.html` — untouched behavioral reference (SHA-256 verified)
- `src/domain/` — pure types, centralized token-driven themes (`themes.ts` — 18 dark & light themes), music models & provider parsers (`music-types.ts`, `music-providers.ts`), constants, date/timezone engine, stats/telemetry + Today's Overview derivations, achievements, timestamp timer state machine + 24h estimated completion time, exam status/countdown, Zod validation & backup merge
- `src/storage/` — isolated `localStorage` repository (`oc_*` keys + `oc_music` preferences) + IndexedDB binary stores (`background-db.ts` in `overclock_media_db`, `music-db.ts` in `overclock_music_db` with safe in-memory fallbacks)
- `src/services/` — Web Audio API procedural sound synthesizer (`audio.ts`), CC0 stereo WAV ambient track synthesizer (`ambient-synth.ts`), singleton HTMLAudioElement controller with seek + smooth Pomodoro ducking (`music-engine.ts`), official Spotify iFrame API adapter (`spotify-adapter.ts`), official YouTube IFrame Player API adapter (`youtube-adapter.ts`), & quote rotator
- `src/state/` — Split `OverclockProvider` (`OverclockDataContext`, `ToastStateContext`, `ToastActionContext`, `OverclockClockContext`, `AlarmStateContext`, `TimerStatusContext`, `OverclockTimerContext`) + isolated `MusicProvider` (`MusicContext.tsx`) with unified capability-aware playback state, queue, repeat/shuffle, lazy IndexedDB Object URL resolution, and Pomodoro alarm ducking (zero Spotify OAuth network calls or polling)
- `src/components/` — F1 tactical UI primitives, memoized telemetry sidebar, global `BackgroundLayer` + lightweight structural `AtmosphericEngine`, `PersistentEmbedHost` (root-level persistent Spotify & YouTube iframes across navigation), `MiniMusicPlayer` (unified capability-gated floating player), `/music` modular control & personal library panels, in-place updating theme-aware Chart.js visualizations, memoized `ExamCountdown`, `TimerAudioPopover`, `AudioSettingsPanel`, `BackgroundManager`, and `ThemeSelector`
- `src/app/` — 8 App Router routes (`/`, `/session`, `/telemetry`, `/subjects`, `/dump`, `/calendar`, `/exams`, `/settings`) + `layout.tsx` + `globals.css`
- `public/` — PWA `manifest.webmanifest`, `icon.svg`, `sw.js`

## Completed Features

- [x] Today's Overview Homepage (`/`) with daily study time, per-subject breakdown chart & tooltips, completed sessions & Pomodoro cycles, configurable daily goal & progress bar, daily session history, active streak, and upcoming exams
- [x] OVERCLOCK Music (`/music` + `PersistentEmbedHost` + Unified `MiniMusicPlayer`) with persistent cross-route playback (Spotify iFrame API, YouTube IFrame Player API, and Local/Ambient Audio), Personal Music Library (multi-file upload, IndexedDB binary storage, queue, seek, shuffle, repeat modes, quota error handling), 6 original CC0 ambient tracks, single-active-source enforcement, independent music volume, autoplay-safe startup restore, and smooth Pomodoro alarm ducking
- [x] Focus / Pomodoro Timer (`/session`) with Start, Pause, Resume, Reset Phase, Abort Cycle, Presets, Custom Sliders, Autostart, Centered 24h Estimated Completion Time (`[Bell] HH:MM`) with midnight rollover & Bell Quick-Audio Popover, Repeating Alarm Stop Control, Quotes, Global Persistent Wallpapers, and Quick Dump
- [x] Telemetry (`/telemetry`) with selectable `Hoy` / `Semana` / `Mes` time ranges, centralized local/timezone period boundaries & `deriveRangeTelemetry` engine, period-over-period comparisons (`vs ayer` / `vs semana anterior` / `vs mes anterior`), Pomodoro cycles & daily goal progress, period-adaptive `PeriodActivityBarChart` & `ProductivityTrendChart` (with daily goal line), informative Subject Distribution tooltip & legend, sessions-by-subject breakdown, and independently memoized 52-week heatmap (theme-aware & in-place updating)
- [x] Subjects (`/subjects`) with Create, Edit, Delete, and orphaned-reference handling
- [x] Brain Dump (`/dump`) with filters, Pin, Explore, Complete, inline Edit (preserving original creation timestamp), configurable Automatic Cleanup (1d / 3d / 7d default / 14d / 30d / custom / Never — pinned notes strictly protected, zero background intervals), lightweight 7-day Recovery Trash (`PAPELERA`), one-click conversion to To-Do without deleting original ideas, and XSS-safe rendering
- [x] Personal To-Do (`/todo`) with Create, inline Edit, Complete/Reopen, Delete, priorities (`Baja` / `Normal` / `Alta`), optional descriptions & due dates, optional Subject association, All / Today / Upcoming / Completed views + search/subject/priority filters, `oc_todos` local-first persistence, backup import/export compatibility, and Brain Dump origin linking
- [x] Calendar (`/calendar`) with month navigation, local-date boundaries, and day inspection
- [x] Exams (`/exams`) with Upcoming, History, Notes, custom types, grade average, and IANA timezone-accurate countdowns
- [x] Settings (`/settings`) with 18 Token-Driven Themes (10 refined F1 + 2 Motorsport + 6 Studio/Atmospheric including Clean Light, zero screen tint overlays), Daily Study Goal config, working Animation/Glow toggles, Procedural Web Audio System, Custom Background Gallery, Custom Quotes, 8 reactive Achievements, Timezone selector, JSON Export, Zod-validated Import (Replace & Merge), and Stats Reset
- [x] Atmospheric Visual Engine (canvas grid + visibility-aware particles + fog + vignette + scanline)
- [x] Lightweight PWA (manifest, icon, static offline service worker)

## Known Issues / Limitations

- Playwright Chromium browser binaries are not installed in this environment; E2E spec (`tests/e2e/overclock.spec.ts`) is authored and ready to run once Chromium is installed.
- Uploaded custom background binaries are stored locally in browser `IndexedDB` (`overclock_media_db`); JSON exports store metadata and external URL backgrounds, while local uploaded blobs remain device-local (falling back gracefully to a themed gradient if imported on another device).
- External image URLs may fail if remote hosts go offline or block hotlinking; `BackgroundLayer` detects load errors and renders a clean gradient fallback with a status notice in Settings.
- No Git commit has been made automatically (per project policy).

## Technical Decisions

1. **Sessions as Single Source of Truth:** All telemetry, subject totals, weekly breakdown, heatmap, streaks, XP, and level are derived purely from `sessions[]`, eliminating drift while keeping `oc_stats` and `subject.totalMinutes` write-through synced for legacy HTML compatibility.
2. **Timestamp-Driven Timer & Single-Shot Completion Deduplication:** Uses target `endTimeMs = Date.now() + remainMs` so background tab throttling never causes clock drift, evaluates ticks outside `setTimer` updaters, and deduplicates completion side effects by `endTimeMs` to prevent React 19 StrictMode duplicate audio playback or double session recording.
3. **Global Background Layer + IndexedDB Binary Storage:** Mounted `<BackgroundLayer />` inside `AppShell` so backgrounds remain applied across all routes; large uploaded static images (JPG/PNG/WEBP/AVIF/BMP ≤ 10MB) are persisted as Blobs in `IndexedDB` (`overclock_media_db`) rather than bloating `localStorage`, while metadata stays backward-compatibly inside `oc_settings`.
4. **Procedural Web Audio Synthesizer with Dynamics Compression:** Synthesizes 5 gentle start sounds and 5 distinct multi-layered completion alarms directly via Web Audio API oscillators, filters, and envelopes routed through a `DynamicsCompressorNode` to achieve loud, clear alarms without harsh clipping or external audio files.
5. **Derived Timer ETA:** Estimated completion time (`getEstimatedCompletionMs(timer, nowMs)`) is computed directly from `TimerState` and local wall-clock time (synced every second), ensuring exact minute/hour/midnight transitions and forward recalculation while paused without any independent visual counter.
6. **Two-Pass `Intl.DateTimeFormat` Timezone Conversion:** Computes exact UTC timestamps for exam wall-clock dates across DST and arbitrary IANA timezones without heavy date libraries.
7. **Locally Bundled Fonts & Chart.js:** Works fully offline with zero CDN dependency.
8. **`preserveSymlinks: true` in `vitest.config.ts`:** Avoids Windows sandbox `realpath` EPERM issues during test execution.

## Current Objective

Final OVERCLOCK Brand Identity (`OverclockLogo` 4 variants + standalone `public/brand/*.svg`), complete Favicon/PWA icon suite (`favicon.svg`, `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`), and centralized optimized Glassmorphism system (8px/12px blur tiers, dark/light theme calibration, zero nested blur stacking, progressive enhancement fallbacks) are implemented and verified with 26/26 test files (116/116 tests), zero lint/type errors, and clean 13/13 production build. Ready for user manual QA on localhost and explicit approval before any Git commit/push.
