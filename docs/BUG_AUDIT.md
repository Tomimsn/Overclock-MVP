# OVERCLOCK — Bug, UX, Security & Debt Audit (Phase 0.5)

> Verified directly against `legacy/overclock_exams.html` (4,109 lines) and real user export `tests/fixtures/overclock_backup_2026-12-11.json` (exported `2026-12-11T03:35:34.543Z`, local time `2026-12-11 00:35-03:00`).

---

## 1. Deep-Dive Investigations (Prompt Priorities)

### 1.1 Telemetry "Esta semana" Weekly Focus Metric — CONFIRMED BUG (Critical)

**Symptom:** On `2026-12-11`, Telemetry displays **3h 0m** (`180 min`) for `ESTA SEMANA`, even though only **1 session (45 min)** occurred in the current week (Mon `2026-12-07` – Sun `2026-12-13`).

**Exact Root Cause Trace (`legacy/overclock_exams.html`):**
1. At `L2508–L2511` (`recordSession`):
   ```js
   const dow = new Date().getDay();
   const idx = dow === 0 ? 6 : dow - 1;
   if (!stats.weekData) stats.weekData = [0, 0, 0, 0, 0, 0, 0];
   stats.weekData[idx] = (stats.weekData[idx] || 0) + minutes;
   ```
   `stats.weekData` is a 7-element weekday accumulator (`[Mon, Tue, Wed, Thu, Fri, Sat, Sun]`) that is **never reset when a new calendar week starts**. Every session ever recorded is permanently added to its weekday slot across all weeks, months, and years.
2. At `L2708` (`renderTelemetry`):
   ```js
   const thisWeekMins = (stats.weekData || [0,0,0,0,0,0,0]).reduce((a, b) => a + b, 0);
   ```
   It sums all 7 slots of `stats.weekData`, which actually equals `totalMinutes` across all time!
3. **Proof from real backup (`overclock_backup_2026-12-11.json`):**
   - Session 1: `timestamp: "2026-11-24T00:53:21.776Z"`, `date: "2026-11-24"`, `minutes: 45`. In UTC-3 (`America/Argentina/Buenos_Aires`), this was **Monday 2026-11-23 21:53:21**. Local `getDay()` = 1 → `weekData[0] += 45`.
   - Session 2: `timestamp: "2026-11-29T19:01:33.898Z"`, `minutes: 45`. **Sunday 2026-11-29** → `weekData[6] += 45`.
   - Session 3: `timestamp: "2026-11-29T22:11:41.536Z"`, `minutes: 45`. **Sunday 2026-11-29** → `weekData[6] += 45` (90).
   - Session 4: `timestamp: "2026-12-08T21:07:41.854Z"`, `minutes: 45`. **Tuesday 2026-12-08** → `weekData[1] += 45`.
   - Stored `stats.weekData`: `[45, 45, 0, 0, 0, 0, 90]` → Sum = `180 min` (`3h 0m`).
   - **Correct value on `2026-12-11` (Mon `2026-12-07` .. Sun `2026-12-13`):** `[0, 45, 0, 0, 0, 0, 0]` → **`0h 45m`** (`45 min`).
4. **Secondary UTC vs Local Date Mismatch (`L2489`):**
   - `const today = new Date().toISOString().split('T')[0];` wrote UTC date `"2026-11-24"` for a session studied at `21:53` local time on `2026-11-23`, while `new Date().getDay()` used local time (Monday). This also affects `heatmap`, `lastStudyDate`, and `streak`.

**Resolution in Migration:**
- Compute weekly focus minutes (`[Mon..Sun]` and total) dynamically from `sessions[]` for the active Monday–Sunday calendar week in local time (or selected timezone).
- Derive each session's calendar day from `session.timestamp` in local time when `timestamp` is a valid ISO string, falling back to `session.date` parsed as local `YYYY-MM-DD`.
- Write local `YYYY-MM-DD` for newly recorded sessions.
- Keep `oc_stats.weekData` synced with the true current-week array on save for legacy compatibility.

---

### 1.2 Subject Distribution Chart & Tooltip — CONFIRMED BUGS & UX GAP

**Inspection (`L2656–L2675` Home Doughnut, `L2760–L2770` Telemetry Pie):**
1. **Stale / denormalized data source:** Both charts read `subjects.map(s => s.totalMinutes || 0)` instead of aggregating `sessions[]`.
   - When `resetStats()` (`L3432`) clears `sessions = []` and resets `stats`, it **never resets `subject.totalMinutes` or `subject.sessions`**, leaving phantom study hours in the charts.
   - On first visit with empty storage (`L4091–L4096`), demo subjects are seeded with fake `totalMinutes: 120, 90, 60` while `sessions: []` and `stats.totalMinutes: 0`.
2. **Missing & orphaned sessions dropped:**
   - Sessions with `subject: ""` ("Sin materia") are completely invisible in the chart, so chart total ≠ `totalMinutes`.
   - Sessions pointing to a deleted subject ID are silently dropped instead of grouped under a consistent `Materia eliminada` bucket.
3. **Fake slice fabrication (`L2659`, `L2765`):**
   - `if (data.every(v => v === 0)) { data[0] = 1; }` (Home) and `sData.fill(1)` (Telemetry) render fake colored slices as if the user studied when they actually have `0` minutes!
4. **Destructive empty state (`L2636`):**
   - `canvas.parentElement.innerHTML = '...'` permanently removes `<canvas id="home-subject-chart">`; adding a subject later cannot render the chart without a full page reload.
5. **Uninformative tooltip (`L2671`, `L2769`):**
   - Legend is hidden (`legend: { display: false }`) and tooltips use Chart.js defaults, showing only a raw integer (e.g., `180`) with no units, no percentage, and no session count.

**Resolution in Migration:**
- Aggregate distribution strictly from `sessions[]` (single source of truth), associating each session with its live subject, `Sin materia` (`subject === ''`), or `Materia eliminada` (orphaned subject ID).
- Show an explicit clean empty state when total study minutes === 0 (never fabricate fake slices).
- Implement an informative custom Chart.js tooltip + compact legend displaying:
  - Subject name
  - Formatted study time (`Xh Ym` / `N min`)
  - Exact percentage of total study minutes (`XX.X%`)
  - Session count (`N sesión` / `N sesiones`)

---

## 2. Complete Bug & Issue Classification

### Confirmed Bugs

| ID | Severity | Area | Location | Description | Fix |
|---|---|---|---|---|---|
| BUG-01 | Critical | Telemetry / Home | `L2508–2511`, `L2708` | `stats.weekData` never resets across weeks; "Esta semana" shows all-time total. | Derive current Mon–Sun week dynamically from `sessions[]`. |
| BUG-02 | Critical | Dates / Sessions | `L2489`, `L2502`, `L2776`, `L2823`, `L3010` | `toISOString().split('T')[0]` writes UTC date instead of local date, shifting evening study sessions to the next day for negative UTC offsets (confirmed in backup session 1). | Use local date helper everywhere; resolve legacy sessions via `timestamp` in local time. |
| BUG-03 | High | Calendar / Stats | `L2730`, `L2998` | `new Date("YYYY-MM-DD")` parses as UTC midnight, shifting the 1st of each month into the previous month in negative UTC offsets. | Parse `YYYY-MM-DD` explicitly as local date parts `(y, m-1, d)`. |
| BUG-04 | High | Exams / Timezone | `L3632–3639` | `examDateInTZ` parses exam wall-clock time in browser local TZ, then converts it to `tz` — completely wrong when `tz !== browserTZ` or around DST. | Convert wall-clock `(date, time)` in target IANA `tz` directly to UTC epoch ms using `Intl.DateTimeFormat` parts arithmetic. |
| BUG-05 | High | Timer / Init | `L4055–4064` | `setTimerPhase('focus')` runs *before* `timer.preset = settings.preset`, so saved `custom` (45m in real backup!) boots showing `20:00` (`popular`) until user re-clicks preset. | Initialize preset & custom durations before computing initial timer phase. |
| BUG-06 | High | Timer | `L2399–2404` | `setInterval(..., 1000)` with `remainSec--` drifts severely in background tabs. | Use timestamp-based `endTimeMs = Date.now() + remainMs` calculation. |
| BUG-07 | High | Timer | `L2388–2420` | No Pause/Resume — clicking play while running immediately calls `abortTimer()`, wiping progress and cycle counter. | Provide distinct Start, Pause, Resume, Reset Phase, and Abort Cycle controls. |
| BUG-08 | High | Charts / Data | `L2656–2675`, `L2760–2770`, `L3432` | Subject charts read denormalized `subject.totalMinutes`, ignore unassigned/deleted subjects, fabricate fake slices on 0 minutes, and stay stale after `resetStats()`. | Derive all subject metrics and charts from `sessions[]`; show real empty states. |
| BUG-09 | High | Brain Dump | `L1610`, `L4089` | Duplicate `Enter` key listener (inline `onkeydown` + `addEventListener`) submits notes twice on Enter. | Single React `onKeyDown` / form `onSubmit` handler. |
| BUG-10 | Medium | Home Chart | `L2636` | Empty state replaces `canvas.parentElement.innerHTML`, permanently destroying the `<canvas>` node. | Conditional React rendering. |
| BUG-11 | Medium | Subjects / Init | `L4091–4096` | First-run demo subjects contain fake `totalMinutes: 120/90/60` and `sessions: 4/3/2` contradicting `sessions: []` and `0h 0m` total. | Start clean or seed demo subjects with `0` minutes so metrics never contradict. |
| BUG-12 | Medium | Achievements | `L3592–3600` vs `L3113–3122` | `checkAchievements()` only checks 4 of 8 achievements; the remaining 4 only unlock when visiting Settings. | Centralize all 8 achievement definitions and evaluate reactively on state changes. |
| BUG-13 | Medium | Settings | `L1685–1691`, `L3576–3577` | `Animaciones` and `Efectos de Brillo` toggles persist booleans but have zero visual effect. | Apply `data-animations="off"` / `data-glow="off"` classes on `body` with CSS overrides. |
| BUG-14 | Medium | Settings / Theme | `L2170`, real backup | Default & backup `theme: "deep-focus"` is not in `THEMES`; falls back silently without normalizing `settings.theme` cleanly in UI highlight. | Normalize legacy theme keys (`deep-focus`, `deepfocus` → `mercedes`, etc.) via `resolveTheme()`. |
| BUG-15 | Medium | CSS | `L540`, `L872` | Invalid `rgba(var(--accent), 0.5)` and `rgba(var(--subj-color), 0.2)` with hex variables — browser silently drops declarations. | Use `rgba(var(--atm-r), var(--atm-g), var(--atm-b), ...)` or `color-mix(in srgb, ...)`. |
| BUG-16 | Medium | Subjects | `L2839` | `editingSubject` declared but Edit Subject feature never implemented. | Implement full Create & Edit subject modal. |
| BUG-17 | Medium | Settings / Import | `L3319–3341`, `L3290–3294` | Import modal omits `exams` and `examNotes` counts from preview and doesn't validate their array types prior to confirmation. | Validate complete backup schema with Zod and display `exams` & `examNotes` in import preview. |
| BUG-18 | Low | Settings UI | `L1672–1675`, `L3080–3081` | Empty `MODO DE ESTUDIO` section heading rendered with blank container. | Remove empty dead section; keep `CONSTRUCTOR — TEMA DE EQUIPO F1`. |
| BUG-19 | Low | Stats / Streak | `L2500–2506` | Streak is never reset to `0` when displaying if the user hasn't studied today or yesterday (e.g., real backup has `lastStudyDate: "2026-12-08"` and `streak: 1` on `2026-12-11` — 3 days later!). | Derive active streak dynamically from session dates (active if last session was today or yesterday; else `0`), and derive `longestStreak` across full session history. |

### Security Issues (Confirmed)

| ID | Severity | Location | Description | Mitigation |
|---|---|---|---|---|
| SEC-01 | High | `L2856`, `L2615`, `L3056` | Subject `name`, `color`, `icon` interpolated unsanitized into `innerHTML`. Malicious backup JSON or subject name triggers XSS. | React JSX auto-escaping + Zod hex color validation (`/^#[0-9a-fA-F]{6}$/`). |
| SEC-02 | High | `L3722–3728`, `L3886–3893`, `L3949–3957` | Exam `title`, `type`, `desc` interpolated unsanitized into `innerHTML`. | React JSX auto-escaping + Zod string validation. |
| SEC-03 | High | `L3997` | `examNotes` text interpolated unsanitized into `innerHTML` (unlike `dump` notes which called `escapeHtml`). | React JSX auto-escaping. |
| SEC-04 | Medium | `L3322`, `L3324` | Imported `filename` and `version` interpolated unsanitized into `innerHTML` in import modal. | React JSX rendering + Zod validation. |
| SEC-05 | Low | `L3065–3075` | External Unsplash URLs loaded directly without CSP/validation on custom overrides. | Keep curated allowlist of background IDs (never accept arbitrary URLs from settings/import). |

### Performance & Technical Debt Issues

| ID | Category | Description | Mitigation |
|---|---|---|---|
| PERF-01 | Canvas | `animateParticles()` calls `getComputedStyle(document.documentElement)` every frame (60fps) and runs even when tab is hidden or animations are disabled. | Cache accent color on theme change, pause `requestAnimationFrame` on `document.hidden` or when `animations === false`, clean up properly on unmount. |
| PERF-02 | Timers | `_examCountdownTimer` and `_examPageCountdownTimer` rebuild full card `innerHTML` every second; interval cleanup relies on DOM presence checks. | Scoped React countdown component updating only text nodes on a clean `useEffect` interval. |
| PERF-03 | Fonts / Assets | Google Fonts & Chart.js loaded from external CDNs (broken offline). | Bundle `chart.js`, `lucide-react`, `@fontsource/barlow-condensed`, and `@fontsource/ibm-plex-mono` locally. |
| DEBT-01 | State | Dual source of truth (`sessions` vs `stats` vs `subjects.totalMinutes`). | Single source of truth (`sessions[]`) with memoized pure derivations and legacy `oc_stats` write-through cache. |
| DEBT-02 | Responsive | Fixed `grid4` / `grid3` / `grid2` and `380px` timer lack mobile breakpoints. | Responsive Tailwind/CSS breakpoints while preserving exact desktop F1 layout. |
