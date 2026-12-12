# OVERCLOCK — Study Operating System

A local-first, dark Formula 1 telemetry-inspired study productivity application migrated from standalone HTML (`legacy/overclock_exams.html`) into a modular **Next.js (App Router) + React + TypeScript + Tailwind CSS** architecture.

---

## Core Features

- **Resumen de Hoy / Today's Overview (`/`)** — Dedicated daily homepage displaying today's total study time, XP earned today, completed focus sessions, average session duration, completed Pomodoro cycles and current cycle progress, configurable daily study goal (inline editor + Settings presets) with remaining time & surplus tracking, interactive Today's Study Time by Subject doughnut chart with rich tooltips, chronological today's session log, active streak, and upcoming exam countdowns.
- **Sesión de Enfoque (`/session`)** — Drift-free timestamp-based Pomodoro timer with 4 presets (`POPULAR`, `MEDIO`, `EXTENDIDO`, `PERSONALIZADO`), Start / Pause / Resume / Reset Phase / Abort Cycle controls, SVG progress ring, centered **Estimated Completion Time** (`[Bell] HH:MM` in 24-hour format with midnight rollover & real-time paused recalculation), bell quick-access audio popover, cycle indicators, subject selector, session objective, procedural Web Audio API sound engine with optional repeating alarms + stop button, motivational quotes, persistent wallpapers, and floating Quick Brain Dump modal.
- **OVERCLOCK Music (`/music` + Compact Persistent Player)** — Integrated study music cockpit inspired by Opera GX with three unified single-active-source providers:
  - **OVERCLOCK Ambient (Native):** 6 original royalty-free (CC0) seamlessly loopable ambient/lo-fi/focus compositions synthesized locally into WAV blobs + user audio uploads (MP3, OGG, WAV, M4A, AAC, WEBM, FLAC up to 50 MB persisted in IndexedDB `overclock_music_db`), collections, shuffle, sequential playback, and independent music volume.
  - **Spotify Embed:** Official `open.spotify.com/embed` integration for tracks, albums, and playlists with URL/URI validation and favorite saving.
  - **YouTube Music:** Official `youtube-nocookie.com/embed` player for reliably embeddable tracks and public playlists (`PL...`, `OLAK5uy_...`) with honest external-open fallbacks for personalized radio mixes (`RD*`), Liked Music (`LM`), and browse/channel pages.
  - **Pomodoro Alarm Ducking:** Automatically and smoothly reduces ambient music volume when a Pomodoro completion alarm sounds and restores the user's configured music volume afterward — completely independent of Pomodoro alarm volume and unaffected when pausing the Pomodoro timer.
- **Telemetría (`/telemetry`)** — Real-time derived telemetry cards, accurate Monday–Sunday weekly focus chart, subject distribution pie chart with detailed hover tooltips (name, duration, percentage, session count), 52-week local-date heatmap, 14-day trend line, and sessions-by-subject bar chart.
- **Materias (`/subjects`)** — Full Create, Edit, and Delete subject management with 10 F1-inspired colors, 15 icons, live session-derived metrics, and safe orphaned-reference handling.
- **Descarga Mental (`/dump`)** — Frictionless thought capture with Pin, Explore Later, Complete, Delete, and filter views.
- **Calendario (`/calendar`)** — Monthly calendar navigation with local-date boundaries, monthly totals, active-day indicators, and per-day session inspection.
- **Exámenes (`/exams`)** — Upcoming, History, and Exam Notes tabs, custom exam types, IANA timezone-accurate countdowns, grade tracking, and grade average bar.
- **Configuración (`/settings`)** — Overhauled token-driven **Theme System** (18 curated themes across Formula 1 Constructors, Motorsport Heritage, and Studio & Atmospheric categories including Minimal Dark, Midnight Blue, Arctic Ice, Cyberpunk, Warm Amber, and Clean Light — with zero full-screen color overlay/tint filters and live mini-UI previews), configurable Daily Study Goal, working Animation & Glow toggles, **Procedural Web Audio System** (5 distinct start sounds + 5 multi-layered completion alarms, per-sound preview, volume, alarm repeat, independent toggles, restore defaults), **Custom Background Gallery** (all 12 built-in wallpapers with fallback gradients, preview-before-apply, static image upload stored in IndexedDB, external HTTPS URL probe & validation, delete & restore default, global persistence across routes), custom quotes, 8 reactive achievements, timezone selector, and validated JSON Export / Import (Replace or Merge) / Stats Reset.
- **Atmospheric Visual Engine & PWA** — Theme-reactive canvas telemetry grid, visibility-aware particle field, radial fog volumes, scanline, manifest, and lightweight offline service worker.

---

## Stack

- **Framework:** Next.js (App Router) + React 19 + TypeScript 5
- **Styling:** Tailwind CSS v4 + Centralized Token-Driven CSS Custom Properties (18 dark & light themes, zero full-screen tint overlays)
- **Icons & Charts:** Lucide React, Chart.js
- **Fonts (bundled locally):** `@fontsource/barlow-condensed`, `@fontsource/ibm-plex-mono`
- **Validation:** Zod v4
- **Persistence:** Local-first `localStorage` preserving legacy `oc_*` keys + `oc_music` preferences + `IndexedDB` (`overclock_media_db` for custom background images, `overclock_music_db` for uploaded audio tracks)
- **Testing:** Vitest, React Testing Library, jsdom, Playwright

---

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run typecheck` | TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | ESLint check |
| `npm run test` | Run Vitest unit & component tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |

---

## Project Structure

```text
overclock/
├── legacy/
│   └── overclock_exams.html         # Untouched original behavioral reference
├── docs/
│   ├── AUDIT.md                     # Original application technical audit
│   ├── DATA_MODEL.md                # Persisted & derived data model
│   ├── MIGRATION_PLAN.md            # Migration architecture & phases
│   ├── BEHAVIORAL_CHECKLIST.md      # Feature-by-feature behavioral contract
│   └── BUG_AUDIT.md                 # Confirmed bugs, root causes & security review
├── public/
│   ├── manifest.webmanifest         # PWA manifest
│   ├── icon.svg                     # App icon
│   └── sw.js                        # Static offline service worker
├── src/
│   ├── app/                         # Next.js App Router pages & globals.css
│   ├── components/                  # UI primitives, Sidebar, Visual Engine, Charts, ExamCountdown
│   ├── domain/                      # Pure TypeScript models, constants, Zod schemas & business logic
│   ├── services/                    # Browser APIs (Web Audio API, Quotes)
│   ├── state/                       # OverclockContext (persistent data + global timer state)
│   └── storage/                     # Isolated localStorage repository (oc_* keys)
├── tests/
│   ├── domain/                      # Unit tests (stats, timer, exams, schemas/storage)
│   ├── components/                  # React Testing Library integration tests
│   ├── e2e/                         # Playwright E2E tests
│   └── fixtures/                    # Real user backup fixture (overclock_backup_2026-12-11.json)
├── PROJECT_STATE.md
└── CHANGELOG.md
```

---

## Data Compatibility

All 8 original `localStorage` keys (`oc_sessions`, `oc_subjects`, `oc_settings`, `oc_notes`, `oc_stats`, `oc_achievements`, `oc_exams`, `oc_exam_notes`) are preserved. Music preferences and external favorites are stored separately under `oc_music`, while uploaded audio binaries live in IndexedDB (`overclock_music_db`). Existing backups exported from `overclock_exams.html` (both v1.0.0 versioned envelopes and legacy flat JSON files) can be imported directly under **Configuración → Datos y Respaldo → Importar**, with full Zod validation and a choice to **Replace** or **Merge**.

---

## OVERCLOCK Music — Architecture & Provider Notes

- **Single Active Source:** Switching from OVERCLOCK Ambient to Spotify or YouTube Music automatically pauses the native HTMLAudioElement; switching between Spotify and YouTube Music unmounts the inactive iframe so sources never overlap.
- **Audio Storage Strategy:** User-uploaded audio files (up to 50 MB) are stored as Blobs in browser IndexedDB (`overclock_music_db` / store `tracks`) with an in-memory fallback, keeping `localStorage` lean. Uploaded tracks remain local to the device/browser.
- **Spotify Embed Limitations:** Uses official `open.spotify.com/embed` iframes. Full-track playback requires an active Spotify login in the same browser; otherwise Spotify plays 30-second previews. Playback and volume controls live inside Spotify's isolated iframe and cannot be controlled or ducked by the parent app.
- **YouTube Music Limitations:** Uses official `youtube-nocookie.com/embed` iframes only for reliably embeddable video IDs and public playlists (`PL...`, `OLAK5uy_...`). Personalized mixes (`RD*`), Liked Music (`LM`), and channel/browse URLs are detected and presented with an explicit external-open link to YouTube Music. Individual tracks whose rights holders disable embedding also provide a one-click external fallback button.
- **Browser Autoplay Restrictions:** If music was enabled before closing the app, OVERCLOCK attempts once on startup to resume Ambient playback. If the browser blocks autoplay (`NotAllowedError`), a single unobtrusive **Reanudar música** control is shown without repetitive retry loops.
