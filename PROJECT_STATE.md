# OVERCLOCK — Project State

**Last updated:** 2026-12-12
**Current phase:** Complete — Migration + Background, Procedural Audio & Timer ETA Improvements Verified

## Project Status

OVERCLOCK (Next.js App Router + React 19 + TypeScript 5 + Tailwind CSS v4) has completed both the full migration from `legacy/overclock_exams.html` and the integrated **Custom Background System**, **Procedural Web Audio System**, and **Timer Estimated Completion Time** improvements.

- **TypeScript (`npm run typecheck`):** PASS (0 errors)
- **ESLint (`npm run lint`):** PASS (0 errors, 0 warnings)
- **Unit & Integration Tests (`npm run test`):** PASS (9 test files, 50/50 tests passing, 0 unhandled errors)
- **Production Build (`npm run build`):** PASS (10/10 static routes prerendered)
- **Live Server Route Smoke Check:** PASS (`/`, `/session`, `/settings`, `/telemetry` returning HTTP 200 with global `BackgroundLayer` mounted)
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
- `src/domain/` — pure types, constants (including 12 verified wallpapers with fallback gradients and 5+5 procedural sound definitions), date/timezone engine, stats/telemetry derivations, achievements, timestamp timer state machine + 24h estimated completion time (`getEstimatedCompletionMs`, `formatTime24h`, `crossesMidnight`), exam status/countdown, Zod validation & backup merge
- `src/storage/` — isolated `localStorage` repository (`oc_*` keys + write-through `oc_stats` legacy cache) + IndexedDB static image blob store (`background-db.ts` using `overclock_media_db` with safe in-memory fallback)
- `src/services/` — Web Audio API procedural sound synthesizer (`ProceduralAudioEngine` with `DynamicsCompressorNode`, 5 gentle start sounds, 5 multi-layered completion alarms, optional alarm repeat & `stopAll()`) & quote rotator
- `src/state/` — `OverclockContext` (hydrated domain state, global persistent timer with deduplicated completion handling, custom background Object URL lifecycle, audio preview/stop controls, and toast system)
- `src/components/` — F1 tactical UI primitives, telemetry sidebar, global `BackgroundLayer` + atmospheric canvas engine, Chart.js telemetry visualizations with rich tooltips, live exam countdown, `TimerAudioPopover`, `AudioSettingsPanel`, and `BackgroundManager`
- `src/app/` — 8 App Router routes (`/`, `/session`, `/telemetry`, `/subjects`, `/dump`, `/calendar`, `/exams`, `/settings`) + `layout.tsx` + `globals.css`
- `public/` — PWA `manifest.webmanifest`, `icon.svg`, `sw.js`

## Completed Features

- [x] Dashboard / Home (`/`)
- [x] Focus / Pomodoro Timer (`/session`) with Start, Pause, Resume, Reset Phase, Abort Cycle, Presets, Custom Sliders, Autostart, Centered 24h Estimated Completion Time (`[Bell] HH:MM`) with midnight rollover & Bell Quick-Audio Popover, Repeating Alarm Stop Control, Quotes, Global Persistent Wallpapers, and Quick Dump
- [x] Telemetry (`/telemetry`) with corrected Monday–Sunday "Esta semana", informative Subject Distribution tooltip & legend, 52-week heatmap, 14-day trend, and sessions-by-subject chart
- [x] Subjects (`/subjects`) with Create, Edit, Delete, and orphaned-reference handling
- [x] Brain Dump (`/dump`) with filters, Pin, Explore, Complete, Delete, and XSS-safe rendering
- [x] Calendar (`/calendar`) with month navigation, local-date boundaries, and day inspection
- [x] Exams (`/exams`) with Upcoming, History, Notes, custom types, grade average, and IANA timezone-accurate countdowns
- [x] Settings (`/settings`) with 10 F1 themes, working Animation/Glow toggles, Procedural Web Audio System (5 start sounds + 5 completion alarms, previews, volume, repeat, independent enable/disable, restore defaults), Custom Background Gallery (fixed built-in wallpapers, preview-before-apply, static image upload to IndexedDB, HTTPS URL probe & validation, delete & restore default, visual fallbacks), Custom Quotes, 8 reactive Achievements, Timezone selector, JSON Export, Zod-validated Import (Replace & Merge), and Stats Reset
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

All migration phases and the Background, Procedural Audio, and Timer ETA improvements are complete and verified. Ready for user manual QA (visual alignment, audio timbre listening, responsive check) and Git commit by the user.
