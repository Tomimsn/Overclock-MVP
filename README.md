# OVERCLOCK — Study Operating System

A local-first, dark Formula 1 telemetry-inspired study productivity application migrated from standalone HTML (`legacy/overclock_exams.html`) into a modular **Next.js (App Router) + React + TypeScript + Tailwind CSS** architecture.

---

## Core Features

- **Resumen de Hoy / Today's Overview (`/`)** — Dedicated daily homepage displaying today's total study time, XP earned today, completed focus sessions, average session duration, completed Pomodoro cycles and current cycle progress, configurable daily study goal (inline editor + Settings presets) with remaining time & surplus tracking, interactive Today's Study Time by Subject doughnut chart with rich tooltips, chronological today's session log, active streak, and upcoming exam countdowns.
- **Sesión de Enfoque (`/session`)** — Drift-free timestamp-based Pomodoro timer with 4 presets (`POPULAR`, `MEDIO`, `EXTENDIDO`, `PERSONALIZADO`), Start / Pause / Resume / Reset Phase / Abort Cycle controls, SVG progress ring, centered **Estimated Completion Time** (`[Bell] HH:MM` in 24-hour format with midnight rollover & real-time paused recalculation), bell quick-access audio popover, cycle indicators, subject selector, session objective, procedural Web Audio API sound engine with optional repeating alarms + stop button, motivational quotes, persistent wallpapers, and floating Quick Brain Dump modal.
- **OVERCLOCK Music (`/music` + Compact Persistent Player)** — Integrated study music cockpit inspired by Opera GX with three unified single-active-source providers:
  - **OVERCLOCK Ambient (Native):** 6 original royalty-free (CC0) seamlessly loopable ambient/lo-fi/focus compositions synthesized locally into WAV blobs + user audio uploads (MP3, OGG, WAV, M4A, AAC, WEBM, FLAC up to 50 MB persisted in IndexedDB `overclock_music_db`), collections, shuffle, sequential playback, and independent music volume.
  - **Spotify Embed:** Official `open.spotify.com/embed` integration for tracks, albums, and playlists with URL/URI validation and favorite saving.
  - **YouTube Music:** Official `youtube.com` IFrame Player API for reliably embeddable tracks and public playlists (`PL...`, `OLAK5uy_...`) with official oEmbed metadata enrichment (`/api/youtube/oembed`) and honest external-open fallbacks for personalized radio mixes (`RD*`), Liked Music (`LM`), and browse/channel pages.
  - **Pomodoro Alarm Ducking:** Automatically and smoothly reduces ambient music volume when a Pomodoro completion alarm sounds and restores the user's configured music volume afterward — completely independent of Pomodoro alarm volume and unaffected when pausing the Pomodoro timer.
- **Telemetría (`/telemetry`)** — Synchronized `Hoy` / `Semana` / `Mes` time-range selector, period-over-period comparisons (`vs ayer`, `vs semana anterior`, `vs mes anterior`), Pomodoro cycles & goal completion, period-adaptive activity & productivity trend charts (with daily goal line), subject distribution doughnut with detailed hover tooltips, sessions-by-subject bar chart, and independently memoized 52-week local-date heatmap.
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

- **OVERCLOCK Music — Architecture & Provider Notes:**
  - **Persistent Playback Host:** `PersistentEmbedHost` (`src/components/music/PersistentEmbedHost.tsx`) and `MusicProvider` are mounted at root application level inside `AppShell.tsx` (never inside `/music`). Spotify and YouTube official iframes stay mounted across navigation and align visually over `/music` docks without recreating or reloading the iframe.
  - **Single Active Source:** Switching from Personal/Ambient Music to Spotify or YouTube Music automatically pauses the other providers via their official APIs; clicking Play inside an embedded iframe also pauses competing sources.
  - **Personal Music Library Storage:** User-uploaded audio files (MP3, OGG, WAV, M4A, AAC, WEBM, FLAC up to 50 MB) are stored as binary Blobs in browser IndexedDB (`overclock_music_db` / store `tracks`) with quota-exceeded error handling, while track metadata, queue, repeat/shuffle, and preferences live in `oc_music` (`localStorage`). Object URLs are resolved lazily on demand and revoked when switching or deleting tracks.
  - **Spotify Embed Limitations:** Uses the official Spotify iFrame API (`open.spotify.com/embed/iframe-api/v1`) for play/pause/resume, seek, and `playback_update` sync. Spotify's official embed API does **not** expose external previous/next track or external volume controls, so those buttons are honestly disabled in the floating mini-player when Spotify is active. Full-track playback requires an active Spotify session in the browser (otherwise 30s previews).
  - **YouTube Music Limitations:** Uses the official YouTube IFrame Player API (`https://www.youtube.com`) for play/pause, seek, volume/ducking, and playlist Previous/Next (enabled only when active content is a public playlist `PL...` / `OLAK5uy_...`). Personalized mixes (`RD*`), Liked Music (`LM`), and browse/channel URLs route to an external-open fallback.
  - **Browser Autoplay Restrictions:** On startup, OVERCLOCK attempts once to restore Ambient playback if previously enabled. If blocked (`NotAllowedError`), a single unobtrusive resume control is shown without retry loops.
