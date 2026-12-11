# OVERCLOCK — Project State

**Last updated:** 2026-12-11
**Current phase:** Complete — Production Build & QA Verified (Phases 0–17 complete)

## Project Status

The complete end-to-end migration of OVERCLOCK from `legacy/overclock_exams.html` to Next.js (App Router) + React 19 + TypeScript + Tailwind CSS v4 is **complete and verified**.

- **TypeScript (`npm run typecheck`):** PASS (0 errors)
- **ESLint (`npm run lint`):** PASS (0 errors, 0 warnings)
- **Unit & Integration Tests (`npm run test`):** PASS (5 test files, 29/29 tests passing)
- **Production Build (`npm run build`):** PASS (10/10 static routes prerendered)
- **Live Server Route Smoke Check:** PASS (11/11 routes + PWA assets returning HTTP 200)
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
- `src/domain/` — pure types, constants, date/timezone engine, stats/telemetry derivations, achievements, timestamp timer state machine, exam status/countdown, Zod validation & backup merge
- `src/storage/` — isolated `localStorage` repository (`oc_*` keys + write-through `oc_stats` legacy cache)
- `src/services/` — Web Audio API procedural sound synth & quote rotator
- `src/state/` — `OverclockContext` (hydrated domain state + global persistent timer + toast system)
- `src/components/` — F1 tactical UI primitives, telemetry sidebar, atmospheric canvas engine, Chart.js telemetry visualizations with rich tooltips, live exam countdown
- `src/app/` — 8 App Router routes (`/`, `/session`, `/telemetry`, `/subjects`, `/dump`, `/calendar`, `/exams`, `/settings`) + `layout.tsx` + `globals.css`
- `public/` — PWA `manifest.webmanifest`, `icon.svg`, `sw.js`

## Completed Features

- [x] Dashboard / Home (`/`)
- [x] Focus / Pomodoro Timer (`/session`) with Start, Pause, Resume, Reset Phase, Abort Cycle, Presets, Custom Sliders, Autostart, Audio, Quotes, Wallpapers, Quick Dump
- [x] Telemetry (`/telemetry`) with corrected Monday–Sunday "Esta semana", informative Subject Distribution tooltip & legend, 52-week heatmap, 14-day trend, and sessions-by-subject chart
- [x] Subjects (`/subjects`) with Create, Edit, Delete, and orphaned-reference handling
- [x] Brain Dump (`/dump`) with filters, Pin, Explore, Complete, Delete, and XSS-safe rendering
- [x] Calendar (`/calendar`) with month navigation, local-date boundaries, and day inspection
- [x] Exams (`/exams`) with Upcoming, History, Notes, custom types, grade average, and IANA timezone-accurate countdowns
- [x] Settings (`/settings`) with 10 F1 themes, working Animation/Glow toggles, Sound controls, Backgrounds, Custom Quotes, 8 reactive Achievements, Timezone selector, JSON Export, Zod-validated Import (Replace & Merge), and Stats Reset
- [x] Atmospheric Visual Engine (canvas grid + visibility-aware particles + fog + vignette + scanline)
- [x] Lightweight PWA (manifest, icon, static offline service worker)

## Known Issues / Limitations

- Playwright Chromium browser binaries are not installed in this environment; E2E spec (`tests/e2e/overclock.spec.ts`) is authored and ready to run once Chromium is installed.
- Session background wallpapers reference curated external Unsplash URLs (fail gracefully to dark theme background when offline).
- No Git commit has been made automatically (per project policy).

## Technical Decisions

1. **Sessions as Single Source of Truth:** All telemetry, subject totals, weekly breakdown, heatmap, streaks, XP, and level are derived purely from `sessions[]`, eliminating drift while keeping `oc_stats` and `subject.totalMinutes` write-through synced for legacy HTML compatibility.
2. **Timestamp-Driven Timer:** Uses target `endTimeMs = Date.now() + remainMs` so background tab throttling never causes clock drift, and runs inside `OverclockProvider` so navigation doesn't interrupt active sessions.
3. **Two-Pass `Intl.DateTimeFormat` Timezone Conversion:** Computes exact UTC timestamps for exam wall-clock dates across DST and arbitrary IANA timezones without heavy date libraries.
4. **Locally Bundled Fonts & Chart.js:** Works fully offline with zero CDN dependency.
5. **`preserveSymlinks: true` in `vitest.config.ts`:** Avoids Windows sandbox `realpath` EPERM issues during test execution.

## Current Objective

Migration complete and ready for user review, manual visual/audio verification, Playwright E2E execution, and initial Git commit.
