# Changelog

All notable changes in the OVERCLOCK migration and subsequent improvements are documented in this file.

## [2.4.0] — 2026-12-12

### Music Player Rework & Personal Music Library
- **Persistent Cross-Route Playback (`PersistentEmbedHost.tsx`):** Moved Spotify and YouTube iframe instances to root application level inside `AppShell.tsx`. Navigating away from `/music` no longer destroys or restarts Spotify or YouTube playback; `/music` docks cleanly onto the live persistent iframes.
- **Official Provider API Adapters:**
  - `src/services/spotify-adapter.ts`: Official Spotify iFrame API integration supporting play/pause/resume, seek, and `playback_update` sync, while honestly disabling unsupported external prev/next and volume controls.
  - `src/services/youtube-adapter.ts`: Official YouTube IFrame Player API integration (`youtube-nocookie.com`) supporting play/pause, seek, volume/Pomodoro ducking, and playlist Next/Previous (enabled only when playing a playlist).
- **Unified Capability-Gated Floating Mini-Player (`MiniMusicPlayer.tsx`):** Works across Ambient/Personal, Spotify, and YouTube Music with live progress, seek, volume (when supported), play/pause, prev/next (when supported), and clear disabled states/tooltips for unsupported provider actions.
- **Personal Music Library Upgrades:** Added multi-file & drag-and-drop audio upload (`MP3/OGG/WAV/M4A/AAC/WEBM/FLAC`), audio duration probing, playback queue (`add/remove/reorder/clear`), seek scrubber, repeat modes (`all`/`one`/`off`), lazy on-demand IndexedDB Object URL resolution, and `QuotaExceededError` handling.

## [2.3.0] — 2026-12-12

### OVERCLOCK Music — Native Ambient Player & External Integrations
- **OVERCLOCK Ambient (Native):** Added 6 original royalty-free (CC0) seamlessly loopable stereo ambient/lo-fi/focus tracks synthesized locally into WAV Blobs (`src/services/ambient-synth.ts`), played via a singleton native `HTMLAudioElement` controller (`src/services/music-engine.ts`) with collections, shuffle, next/previous, loop, independent volume, and mute.
- **User Audio Uploads (IndexedDB):** Added `src/storage/music-db.ts` supporting MP3, OGG, WAV, M4A, AAC, WEBM, and FLAC up to 50 MB stored as Blobs in `overclock_music_db` (with safe in-memory fallback), graceful missing-file detection, and track deletion.
- **Spotify Embed:** Added official `open.spotify.com/embed` integration (`SpotifyEmbedPanel.tsx`, `parseSpotifyUrl`) supporting tracks, albums, playlists, localized paths, and `spotify:` URIs with theme-aware dark/light embeds and favorite saving.
- **YouTube Music Integration:** Added official `youtube-nocookie.com/embed` support (`YouTubeMusicPanel.tsx`, `parseYouTubeMusicUrl`) for reliably embeddable tracks and public playlists (`PL...`, `OLAK5uy_...`) plus honest external-open fallbacks for dynamic radio mixes (`RD*`), personal playlists (`LM`/`LL`/`WL`), and browse/channel pages.
- **Unified Single Active Source & Persistent Compact Player:** Added `MusicProvider` (`src/state/MusicContext.tsx`) enforcing single-source playback, autoplay-safe startup restore with a non-intrusive resume banner, a global Opera GX-inspired collapsible `MiniMusicPlayer` (`src/components/music/MiniMusicPlayer.tsx`), and the dedicated `/music` page (`src/app/music/page.tsx`) added to sidebar navigation.
- **Pomodoro Alarm Ducking:** Integrated smooth, race-free automatic ambient music volume reduction during Pomodoro completion alarms with clean restoration afterward — completely independent of Pomodoro alarm volume and unaffected by Pomodoro pause.

## [2.2.0] — 2026-12-12

### Today's Overview Homepage (`/`) & Daily Goal
- Replaced the legacy general home page with a dedicated **Resumen de Hoy / Today's Overview** dashboard driven by pure `deriveDailyOverview()` (`src/domain/stats.ts`) using local calendar day attribution consistent with Telemetry and Calendar (including midnight-crossing sessions).
- Added daily KPIs (Focus Time Today + XP today, Completed Sessions + true average duration, Completed Pomodoro Cycles + current cycle block progress, Daily Goal %), interactive Today's Study Time by Subject doughnut chart with rich hover tooltips and clean empty states, chronological today's session history, and compact upcoming exams.
- Added configurable **Daily Study Goal** (`settings.dailyGoalMinutes`, default 120m, validated 15–720m in `oc_settings`) editable both inline on Today's Overview and in Settings.

### Theme System Overhaul (Zero Full-Screen Color Overlay)
- **Removed full-screen color tint / red overlay completely:** Eliminated hue-tinted backgrounds and text (`#1a0404`, `#b26262`, etc.), removed the 3 full-screen blurred color fog layers (`.atm-fog-a/b/c`), removed the tinted vignette and scanline sweep, and removed colored inset card washes.
- Built a centralized design-token engine (`src/domain/themes.ts` + `applyThemeTokensToDocument`) that applies clean neutral surfaces, high-contrast typography, accessible `--accent-contrast` button ink, semantic colors, and adaptive Chart.js tokens onto `:root` without duplicate stylesheets.
- Refined all **10 F1 Constructor themes** (Mercedes AMG, Scuderia Ferrari, Red Bull Racing, McLaren F1, Aston Martin, Alpine F1, Williams Racing, Haas F1 Team, Kick Sauber, Visa Cash App RB) on crisp neutral carbon surfaces.
- Added **8 new themes**: **Porsche Weissach**, **Gulf Heritage**, **Minimal Dark**, **Midnight Blue**, **Arctic Ice**, **Cyberpunk**, **Warm Amber**, and **Clean Light** (full light-mode support).
- Built an upgraded **Theme Selector** (`src/components/settings/ThemeSelector.tsx`) with category filters (`TODOS`, `FÓRMULA 1`, `MOTORSPORT`, `ESTUDIO`) and authentic mini-interface previews.

### Performance & Responsive Polish
- **Context split (`OverclockContext.tsx`):** Isolated `OverclockDataContext`, `TimerStatusContext`, and `OverclockTimerContext` so 1-second timer ticks produce zero re-renders in `BackgroundLayer`, `AtmosphericEngine`, `Sidebar`, `HomePage`, `TelemetryPage`, `SettingsPage`, `CalendarPage`, `SubjectsPage`, `DumpPage`, and `ExamsPage`.
- **Midnight-only telemetry recomputation:** Replaced per-minute `todayTick` dependencies with `todayKey`, eliminating 1,439 redundant full-history recalculations per day.
- **In-place Chart.js updates & memoization (`TelemetryCharts.tsx`):** Wrapped all 4 chart components in `React.memo`, reused live `Chart` instances via `chart.update()` instead of destroying/recreating on updates, added a defensive 2D context guard, and made axes/tooltips adapt cleanly to light and dark themes.
- **Lightweight `AtmosphericEngine` & `ExamCountdown`:** Debounced canvas resize via `requestAnimationFrame`, reduced particle count, disabled particles on narrow mobile viewports and `prefers-reduced-motion`, and paused `ExamCountdown` intervals when hidden or static (`HOY`/past).
- **Responsive design polish:** Improved mobile bottom navigation safe-area spacing, typography scaling (`tabular-nums`), touch targets, mobile-friendly form/card wrapping across `/`, `/session`, `/telemetry`, `/subjects`, `/dump`, `/calendar`, `/exams`, and `/settings`.

## [2.1.0] — 2026-12-12

### Custom Background System
- **Fixed broken & vanishing backgrounds:** Replaced HTTP 404 Unsplash URL on `rain` (`LLUVIA URBANA`) with a verified image, added tailored CSS fallback gradients for all 12 built-in wallpapers, elevated background visibility (`0.28` opacity under a balanced readability scrim), and moved `<BackgroundLayer />` into `AppShell` so the selected wallpaper persists across all routes and never resets on navigation.
- **Custom static images (Upload & URL):** Added `src/storage/background-db.ts` (`IndexedDB` `overclock_media_db` with safe in-memory fallback) to store uploaded static images (JPG, PNG, WEBP, AVIF, BMP up to 10MB) without bloating `localStorage`, plus external HTTPS URL validation and live image probing. Videos, SVGs, GIFs, and unsafe protocols (`javascript:`, `data:`, `file:`) are rejected cleanly.
- **Gallery & Preview-Before-Apply:** Rebuilt Settings background selector (`BackgroundManager.tsx`) with a live preview stage before applying, custom background deletion, default restoration (`cyber`), and clear loading/error/fallback states.
- **Persistence compatibility:** Updated `normalizeSettings` and `mergeAppData` in `src/domain/schemas.ts` to preserve valid `custom_bg_*` selections across reloads and backup merges without breaking legacy `oc_settings` data.

### Procedural Web Audio System
- **Zero-asset Web Audio synthesizer (`src/services/audio.ts`):** Built `ProceduralAudioEngine` with a `DynamicsCompressorNode`, autoplay-safe `AudioContext` unlocking on user interaction, and `stopAll()` cancellation.
- **5 distinct start sounds:** `pulse-chime`, `telemetry-ping`, `pit-release`, `glass-tap`, `cyber-lock` — short, gentle, minimalist technological cues.
- **5 distinct multi-layered completion alarms:** `apex-horn`, `sector-beacon`, `checkered-fanfare`, `radar-klaxon`, `chrono-bell` — loud, multi-frequency/multi-oscillator alarms with optional repeat mode and direct `DETENER ALARMA` UI stop button.
- **Dedicated Settings Audio Panel (`AudioSettingsPanel.tsx`):** Independent start/completion toggles, sound pickers with per-sound preview buttons, master volume slider, alarm repeat toggle, persistence in `oc_settings`, and Restore Defaults.
- **Duplicate playback prevention:** Moved timer tick completion side effects out of React state updaters and deduplicated completions by `endTimeMs`, preventing React 19 StrictMode double playback and ensuring zero sounds on pause, resume, reset, or abort. Also fixed `toastTimerRef` cleanup on provider unmount.

### Timer — Estimated Completion Time & Quick Audio Access
- **Centered `[Bell] HH:MM` indicator:** Added Samsung Clock-inspired estimated completion time (`data-testid="timer-eta-control"`) directly inside the timer ring center in 24-hour format with `+1D` midnight crossover indicator.
- **State-derived calculation (`src/domain/timer.ts`):** Pure `getEstimatedCompletionMs(state, nowMs)`, `formatTime24h`, and `crossesMidnight` compute ETA strictly from `TimerState` and local wall-clock time, updating accurately across start, pause (recalculating forward while paused), resume, reset, preset/duration changes, cycle completion, and midnight rollovers.
- **Bell Quick-Audio Popover (`TimerAudioPopover.tsx`):** Clicking the bell/ETA control opens an inline quick sound settings dialog directly on `/session`, fully synchronized with Settings.

## [2.0.0] — 2026-12-11

### Architecture & Migration
- Migrated standalone `overclock_exams.html` into a modular Next.js (App Router) + React 19 + TypeScript 5 + Tailwind CSS v4 application while preserving `legacy/overclock_exams.html` untouched as behavioral reference.
- Separated pure domain models, Zod schemas, business logic, isolated `localStorage` repository (`oc_*` keys), platform services (Web Audio API, quotes), global React state/timer provider, reusable F1 UI primitives, Chart.js wrappers, and atmospheric canvas engine.
- Bundled `Barlow Condensed` and `IBM Plex Mono` locally via `@fontsource` for reliable offline rendering.
- Added lightweight PWA manifest, vector icon, and static offline service worker.

### Bug Fixes
- **BUG-01 (Weekly Focus "Esta semana"):** Replaced permanent all-time `stats.weekData` accumulator with dynamic Monday–Sunday calendar-week derivation from `sessions[]`. Verified against `overclock_backup_2026-12-11.json` (`0h 45m` for week Dec 7–13 instead of `3h 0m`).
- **BUG-02 / BUG-03 (UTC vs Local Date Shifts):** Fixed evening session date shifts and 1st-of-month calendar/monthly misattribution by deriving local calendar date keys from `session.timestamp` and parsing `YYYY-MM-DD` without UTC midnight shifting.
- **BUG-04 (Exam Timezone Math):** Replaced broken `toLocaleString` round-trip in `examDateInTZ` with accurate two-pass `Intl.DateTimeFormat` wall-clock-to-UTC conversion supporting DST and non-local IANA timezones.
- **BUG-05 / BUG-06 / BUG-07 (Timer Accuracy & Controls):** Fixed preset initialization order (saved `custom` duration loads immediately), switched to drift-free `Date.now()` target timestamps, added Pause & Resume distinct from Reset Phase and Abort Cycle, and kept the timer running across client-side route navigation.
- **BUG-08 / BUG-10 / BUG-11 (Subject Charts & Consistency):** Derived subject stats and charts strictly from `sessions[]`, added `Sin materia` and `Materia eliminada` buckets, removed fake zero-minute slices and fake demo stats, fixed destructive empty-state canvas removal, and implemented rich hover tooltips (subject name, duration, percentage, session count) + compact legend.
- **BUG-09 (Brain Dump Double Submit):** Removed duplicate Enter key listener.
- **BUG-12 (Achievements):** Centralized and reactively evaluated all 8 achievements across sessions, subjects, and dump notes.
- **BUG-13 (Interface Toggles):** Wired `Animaciones` and `Efectos de Brillo` toggles to `data-animations` / `data-glow` CSS rules and canvas particle loop.
- **BUG-14 (Legacy Theme Normalization):** Normalized legacy `"deep-focus"` theme key cleanly to `"mercedes"`.
- **BUG-15 (Invalid CSS):** Replaced invalid `rgba(hex-var, alpha)` rules with valid RGB CSS variables.
- **BUG-16 (Edit Subject):** Implemented full Edit Subject flow alongside Create and Delete.
- **BUG-17 (Import/Export):** Added full Zod validation, `exams` / `examNotes` preview counts, and Replace vs Merge import modes.
- **BUG-19 (Stale Streak):** Derived active streak dynamically (resets to `0` when last session is older than yesterday while preserving `longestStreak`).

### Security
- Eliminated all `innerHTML` XSS vectors in Subjects, Exams, Exam Notes, Calendar, and Import Preview via React rendering and Zod input/color/background allowlist validation.
