# OVERCLOCK — Behavioral Checklist (Phase 0)

> Behavioral contract derived directly from `legacy/overclock_exams.html` (4,109 lines) and verified against real user backup `overclock_backup_2026-12-11.json`.

---

## 1. Navigation & Shell

- [ ] Fixed left telemetry rail sidebar (44px wide on desktop, responsive navigation on mobile).
- [ ] Vertical `OC` logo mark with team livery top stripe (`--team-stripe`).
- [ ] 8 routes accessible via sidebar icons with hover HUD tooltips:
  1. `CENTRO DE MANDO` (`/`)
  2. `SESIÓN DE ENFOQUE` (`/session`)
  3. `TELEMETRÍA` (`/telemetry`)
  4. `MATERIAS` (`/subjects`)
  5. `DESCARGA MENTAL` (`/dump`)
  6. `CALENDARIO` (`/calendar`)
  7. `EXÁMENES` (`/exams`)
  8. `CONFIGURACIÓN` (`/settings`)
- [ ] Active route indicator bar (`2px` accent rail on left) and mode dot pulse in sidebar footer.
- [ ] Atmospheric visual engine behind content: 3 radial fog volumes, perspective telemetry grid canvas, ~58 floating dust particles, vignette, and 14s top-to-bottom scan line.

## 2. Dashboard / Home (`/`)

- [ ] HUD header with title `CENTRO DE MANDO`, localized uppercase Spanish date (`DÍA, DD MES — SISTEMA LISTO`), streak badge (`N DÍAS DE RACHA`), and `INICIAR SESIÓN` primary button navigating to `/session`.
- [ ] 4 primary stat cards:
  - `ENFOQUE TOTAL` (`Xh Ym`)
  - `SESIONES` (total completed count)
  - `PUNTUACIÓN` (focus score 0–100)
  - `NIVEL` (1–11 based on XP thresholds)
- [ ] `IMPULSO DE ENFOQUE` panel: 10-segment momentum bar (`min(10, floor(totalSessions / 2))`) + 7-day weekly mini bar chart (`L M X J V S D`) representing the **current calendar week** (Monday–Sunday).
- [ ] `RANGO Y PROGRESIÓN` panel: Rank badge (`NOVATO`, `CONSTANTE`, `ÉLITE`, `SOBRECARGADO`, `ARMA ACADÉMICA`), total XP, XP progress bar to next level, current/next XP labels.
- [ ] `SESIONES RECIENTES` panel: Latest 5 sessions (newest first) with subject color indicator, subject name (or `Sin Materia` / deleted subject label), date + time, formatted duration, and empty state.
- [ ] `DISTRIBUCIÓN POR MATERIA` panel: Doughnut chart derived from actual sessions with informative hover tooltip (subject name, time, percentage, session count) and clean empty state when no study minutes exist.
- [ ] `PRÓXIMOS EXÁMENES` widget: Red pulse dot, `VER TODOS →` button to `/exams`, up to 3 nearest upcoming/today exams with live 1-second segmented countdown (`DÍAS : HORAS : MIN : SEG`) or `HOY` badge, or empty state with `CREAR EXAMEN →`.

## 3. Focus / Pomodoro Timer (`/session`)

- [ ] Session background image layer (`opacity: 0.05`, ambient drift) controlled by `settings.selectedBg`.
- [ ] Top bar: Subject color badge + subject selector dropdown (`Sin Materia` + all subjects), cycle progress indicator (`1..maxCycles` horizontal bars showing done/active/pending), and live green status dot (`ACTIVO` / `EN PAUSA` / `LISTO`).
- [ ] Top-right hamburger configuration menu (`pomo-dropdown`) with:
  - 4 presets: `POPULAR` (20/5/15), `MEDIO` (40/8/20), `EXTENDIDO` (60/10/25), `PERSONALIZADO` (custom sliders).
  - Custom sliders: Focus (5–120m step 5), Short Break (2–30m step 1), Long Break (5–45m step 5), Cycles (1–10 step 1).
  - `INICIO AUTOMÁTICO` toggle synced with Settings.
- [ ] Hero SVG progress ring (`380px` desktop, responsive on smaller viewports) with outer border, telemetry ticks, track ring, smooth progress arc colored by phase (`--accent` for focus, `--green` for short break, `--purple` for long break), large `MM:SS` countdown, and phase label (`ENFOQUE`, `DESCANSO CORTO`, `DESCANSO LARGO`).
- [ ] Document title reflects running countdown (`MM:SS — OVERCLOCK`).
- [ ] Timer controls: Start, Pause, Resume, Reset (resets current phase), Abort (cancels active cycle & returns to focus phase 0).
- [ ] Timestamp-based drift-free timing (`Date.now()` target end timestamp).
- [ ] On focus completion: records session with local date, ISO timestamp, duration, and selected subject; increments cycle; switches to `break` or `longbreak` (when `cycle >= maxCycles`); plays procedural Web Audio sound; shows toast; rotates motivational quote; auto-starts next phase after 1.5s if `autostart` is enabled.
- [ ] Preset summary strip (focus / short break / long break / cycles).
- [ ] Motivational quote bar (hidden if `showQuotes === false`), rotates every 5 minutes and on phase transitions.
- [ ] Session objective text input.
- [ ] Floating Quick Brain Dump FAB button (bottom-right) opening Quick Capture modal without stopping the timer.
- [ ] Timer persists seamlessly across client-side route navigation (doesn't die when checking Calendar/Telemetry/Exams mid-session).

## 4. Telemetry (`/telemetry`)

- [ ] Header `PANEL DE TELEMETRÍA` with `SISTEMAS EN LÍNEA` live indicator.
- [ ] 6 telemetry metric cards:
  1. `TIEMPO TOTAL` (`Xh Ym`)
  2. `SESIONES COMPLETADAS` (count + `N ciclos pomodoro completos`)
  3. `DURACIÓN MEDIA` (`Xm` per session)
  4. `RACHA ACTUAL` (`Xd` + `Récord: Y días`)
  5. `ESTA SEMANA` (`Xh Ym` — **current calendar week Mon–Sun only**)
  6. `DÍAS ACTIVOS` (unique days with ≥1 session)
- [ ] `HORAS DE ENFOQUE SEMANALES` bar chart (`Lun`..`Dom` for the current calendar week) with formatted `Xh Ym` tooltips.
- [ ] `DISTRIBUCIÓN POR MATERIA` pie/doughnut chart derived from sessions, with informative tooltip showing:
  - Subject name (plus `Sin materia` / `Materia eliminada` if applicable)
  - Actual study duration (`Xh Ym` / `N min`)
  - Percentage of total study time
  - Session count
- [ ] `MAPA DE CALOR — ÚLTIMAS 52 SEMANAS` (364-day local-date heatmap grid with intensity scaling and date + duration hover tooltip).
- [ ] `MINUTOS DIARIOS — ÚLTIMAS 2 SEMANAS` (14-day local-date line chart).
- [ ] `SESIONES POR MATERIA` (horizontal bar chart derived from sessions, matching subject distribution).

## 5. Subjects (`/subjects`)

- [ ] Grid of subject cards with color left rail, icon, name, session count, progress bar (toward 300m / 5h milestone), and 3 mini stats (`ESTUDIADO`, `SESIONES`, `PROM/SESIÓN`) computed dynamically from sessions.
- [ ] Create new subject modal: name, 10 F1-inspired colors, 15 emoji icons.
- [ ] Edit existing subject (name, color, icon).
- [ ] Delete subject (with confirmation if referenced by sessions or exams, preserving historical sessions/exams gracefully via orphaned-reference handling).
- [ ] Subject selector in Focus and Exams updates immediately.

## 6. Brain Dump (`/dump`)

- [ ] Header `DESCARGA MENTAL` with live `N NOTAS` and `M FIJADAS` tag counters.
- [ ] Single-line capture input (`Enter` key + `CAPTURAR` button, no duplicate firing).
- [ ] Filter buttons: `TODAS`, `FIJADAS`, `EXPLORAR DESPUÉS`, `COMPLETADAS`.
- [ ] Notes listed newest-first with safe text rendering (no HTML injection), timestamp, status tags (`FIJADA`, `EXPLORAR`, `HECHO`), and action buttons (Pin, Explore Later, Complete, Delete).
- [ ] Quick Dump modal accessible from Focus session page saves directly to `oc_notes`.

## 7. Calendar (`/calendar`)

- [ ] Header `CALENDARIO DE ESTUDIO` with month navigation (`‹` / `MES AÑO` / `›`).
- [ ] 4 monthly stat cards: `SESIONES ESTE MES`, `HORAS ESTE MES`, `DÍAS ACTIVOS`, `RACHA ACTUAL`.
- [ ] Monday-first 7-column calendar grid (`LUN`..`DOM`) with leading/trailing dimmed cells, `today` highlight using local date, and `has-session` indicator dot.
- [ ] Clicking any day opens `SESIONES DEL YYYY-MM-DD` detail panel listing sessions with subject color, name, time, and duration.

## 8. Exams (`/exams`)

- [ ] 2-column layout (responsive 1-column on mobile): tabbed list on left (`PRÓXIMOS`, `HISTORIAL`, `NOTAS`), sticky create/edit form on right.
- [ ] Create / Edit exam: Subject selector, Title (required), Short description, Date (required), Time (optional, defaults to 23:59), Type (`Parcial`, `Recuperatorio`, `Final`, `TP`, `Entrega`, `Oral`, `Quiz`, `Otro` with custom input), Status (`pending`, `approved`, `failed`), Grade (`0–10` decimal).
- [ ] Live 1-second segmented countdown (`DÍAS : HORAS : MIN : SEG`) with urgent (<24h red) and `HOY` (amber, within 24h past scheduled time) states.
- [ ] Timezone-accurate conversion using the user's selected IANA timezone (`auto` or 20 common zones).
- [ ] History tab: grade average bar (`PROMEDIO DE NOTAS` + count of graded exams) + past/approved/failed exams sorted newest-first with status badge and grade display.
- [ ] Exam Notes tab: textarea to add general exam notes, list with timestamps and delete action (XSS-safe).

## 9. Settings, Audio, Quotes, Achievements, Import/Export (`/settings`)

- [ ] 10 F1 Constructor themes (`mercedes`, `ferrari`, `redbull`, `mclaren`, `astonmartin`, `alpine`, `williams`, `haas`, `sauber`, `rb`) with livery strip, active glow, instant CSS variable & canvas redraw.
- [ ] Interface toggles: `Animaciones` (actually toggles motion/animations), `Efectos de Brillo` (actually toggles glows), `Inicio Automático`.
- [ ] Sound controls: `Sonidos del Sistema` toggle, `Volumen` slider (0–100%), `▶ PROBAR` button playing procedural Web Audio tone.
- [ ] Session Background selector (12 options: `NINGUNO` + 11 themed wallpapers).
- [ ] Motivational Quotes: `Mostrar Citas` toggle, add custom quote, list & delete custom quotes.
- [ ] Achievements: all 8 achievements evaluated reactively across sessions, streak, total minutes, subjects, and notes, with toast notification on unlock.
- [ ] Timezone selector (`Detección automática` + 20 IANA zones) affecting exam countdowns.
- [ ] Data management:
  - `EXPORTAR`: downloads `overclock_backup_YYYY-MM-DD.json` in v1.0.0 versioned envelope compatible with legacy app.
  - `IMPORTAR`: accepts `.json`, validates with Zod (supporting both v1.0.0 envelope and legacy flat format), opens confirmation modal with detailed summary & warnings (never silently overwrites), supports Replace or Merge option, restores cleanly and updates UI.
  - `REINICIAR`: confirmation modal/dialog to reset study history/sessions and stats cleanly without leaving stale subject counters.

## 10. Persistence & Data Compatibility

- [ ] Preserves all 8 legacy `localStorage` keys (`oc_sessions`, `oc_subjects`, `oc_settings`, `oc_notes`, `oc_stats`, `oc_achievements`, `oc_exams`, `oc_exam_notes`).
- [ ] Loads `overclock_backup_2026-12-11.json` cleanly (normalizing legacy `theme: "deep-focus"` to `mercedes`, preserving all 4 sessions, subject `ASI`, custom 45m focus preset, and `first_session` achievement).
- [ ] Does not seed fake demo stats on subjects when `sessions` is empty.
