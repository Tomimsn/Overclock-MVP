# Changelog

All notable changes in the OVERCLOCK migration are documented in this file.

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
