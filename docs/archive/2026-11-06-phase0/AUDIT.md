# OVERCLOCK — Auditoría Técnica (Fase 0)

> **Archivo fuente:** `legacy/overclock_exams.html` — 4109 líneas  
> **Fecha de auditoría:** 2026-11-06  
> **Versión del backup:** `1.0.0`

---

## 1. Estructura General

OVERCLOCK es una **SPA (Single Page Application) monolítica** auto-contenida en un solo archivo HTML que integra:

| Capa | Líneas aprox. | Descripción |
|------|---------------|-------------|
| CSS  | 1–1251        | ~1250 líneas de estilos inline en `<style>` |
| HTML | 1253–1978     | ~725 líneas de estructura de páginas, modales y toasts |
| JS   | 1981–4109     | ~2130 líneas de lógica de aplicación en `<script>` |

**Dependencias externas:**
- Google Fonts (Barlow Condensed + IBM Plex Mono) vía CDN
- Chart.js 4.4.1 vía CDN (`cdnjs.cloudflare.com`)

No hay bundler, transpilador, framework, ni paquetes npm.

---

## 2. Navegación y Layout

### Sidebar (barra lateral izquierda)
- Ancho fijo: **44px**, posición `fixed`, z-index 100
- Logo vertical "OC" en `writing-mode: vertical-rl`
- 7 botones de navegación + 1 de configuración (en el footer)
- Indicador activo: barra lateral izquierda de 2px con color `--accent`
- Tooltips flotantes al hover con animación de deslizamiento

### Páginas
- 8 páginas (divs con `class="page"`), alternadas por `display:none/block`
- Navegación por función global `nav(pageName)` que:
  1. Oculta todas las páginas
  2. Desactiva todos los botones
  3. Muestra la página seleccionada
  4. Ejecuta el render correspondiente (`renderHome()`, `renderTelemetry()`, etc.)
- Animación de entrada: `pageActivate` (fade + blur 0.5s)
- Stagger en cards hijas con `slideUpFade` y delays incrementales

### Páginas identificadas:
1. **`page-home`** — Centro de Mando (Dashboard)
2. **`page-session`** — Sesión de Enfoque (Timer Pomodoro)
3. **`page-telemetry`** — Panel de Telemetría (Estadísticas)
4. **`page-subjects`** — Materias de Estudio
5. **`page-dump`** — Descarga Mental (Brain Dump)
6. **`page-calendar`** — Calendario de Estudio
7. **`page-settings`** — Configuración del Sistema
8. **`page-exams`** — Exámenes / Evaluaciones

---

## 3. Sistema Visual (CSS)

### 3.1 Design Tokens (Variables CSS `:root`)
```
Colores primarios: --cyan (#00e5ff), --red (#ef1a2d), --amber (#ff8000), --purple (#b052ff), --green (#00d2be)
Backgrounds:       --bg (#030508), --bg2 (#07090e), --bg3 (#0b0e15), --bg4 (#11151e)
Superficies:       --surface (rgba 0.015), --surface2 (rgba 0.03)
Bordes:            --border (rgba 0.04), --border2 (rgba 0.08)
Texto:             --text (#e2e8f0), --text2 (#94a3b8), --text3 (#475569)
Accent:            --accent (#00e5ff), --accent-glow (rgba 0.08)
Tipografía:        --font-hud (Barlow Condensed), --font-body (Barlow Condensed), --font-mono (IBM Plex Mono)
Radios:            --r, --r2, --r3 (todos 2px — esquinas industriales)
```

### 3.2 Temas F1 (10 constructores)
Cada tema redefine: `--accent`, `--accent2`, `--accent-glow`, `--bg/bg2/bg3/bg4`, `--border/border2`, `--text/text2/text3`, `--atm-r/g/b` (para niebla), `--team-stripe` (gradiente), `--team-wallpaper`.

| Clave           | Equipo F1                | Color primario | Color secundario |
|-----------------|--------------------------|----------------|------------------|
| `mercedes`      | Mercedes AMG Petronas    | `#00d2be`      | `#c0c0c0`        |
| `ferrari`       | Scuderia Ferrari         | `#e8002d`      | `#ffcc00`        |
| `redbull`       | Oracle Red Bull Racing   | `#3671c6`      | `#ffd700`        |
| `mclaren`       | McLaren F1 Team          | `#ff8000`      | `#00a0dc`        |
| `astonmartin`   | Aston Martin Aramco      | `#00594f`      | `#cedc00`        |
| `alpine`        | BWT Alpine F1            | `#0093d0`      | `#ff87bc`        |
| `williams`      | Williams Racing          | `#37bedd`      | `#ffffff`        |
| `haas`          | MoneyGram Haas F1        | `#e8172c`      | `#b0b0b0`        |
| `sauber`        | Stake F1 Kick Sauber     | `#52e252`      | `#b8ff00`        |
| `rb`            | Visa Cash App RB         | `#6692ff`      | `#ffb800`        |

### 3.3 Sistema Atmosférico (Visual Iteration 8)
- **Contenedor fijo** `.atm-root` con z-index 0 detrás de toda la UI
- **3 volúmenes de niebla** (`.atm-fog-a/b/c`): gradientes radiales animados con `blur(90px)`
- **Grilla de telemetría** (`<canvas id="atm-grid">`): líneas horizontales y verticales dibujadas con JS
- **Campo de partículas** (`<canvas id="atm-particles">`): ~58 partículas con drift, fade y respawn
- **Viñeta** (`.atm-vignette`): oscurecimiento radial de esquinas
- **Línea de escaneo** (`.atm-scanline`): barrido vertical CSS, 14s por ciclo

### 3.4 Animaciones definidas
```
pageActivate    — Fade+blur de entrada de página (0.5s)
slideUpFade     — Entrada escalonada de cards (0.6s)
telemetryPulse  — Pulso del indicador live (2s loop)
heroTimerBreathe — Respiración del anillo SVG (4s loop)
textBreathe     — Respiración del texto del timer (4s loop)
ambientDrift    — Movimiento sutil del fondo de sesión (40s loop)
fog-drift-a/b/c — Movimiento de niebla atmosférica (28s/36s/44s)
scan-sweep      — Barrido de la scanline (14s linear)
hud-breathe     — Pulso del icono activo del sidebar (4s)
sector-pulse    — Pulso del mode-dot del sidebar (3s)
pulse-cycle     — Pulso de los cycle-dots del timer (2s)
exam-pulse      — Pulso del dot de exámenes próximos (2s)
exam-today-border — Parpadeo del borde de examen del día (2s)
soundAnim       — Animación de barras del indicador de sonido (0.8s)
```

### 3.5 Componentes CSS reutilizables
- `.panel`, `.chart-wrap` — Contenedores con gradiente, borde, corner brackets (::before/::after)
- `.stat-card` — Tarjetas métricas con left rail animado, corner triangle
- `.card`, `.card-glow` — Cards básicas y con glow
- `.btn`, `.btn-primary`, `.btn-outline`, `.btn-ghost`, `.btn-danger` — Sistema de botones
- `.tag-*` — Tags de colores (cyan, red, amber, purple, green)
- `.progress-track` / `.progress-bar` — Barras de progreso
- `.toggle` / `.toggle-slider` — Switches on/off
- `.modal-overlay` / `.modal` — Sistema de modales con corner brackets amplias
- `.toast` — Notificación flotante inferior derecha

### 3.6 Responsive
- Media query `@media (max-width: 900px)`: `theme-grid` pasa de 5 a 3 columnas; `exam-page-grid` pasa de 2 columnas a 1
- No hay breakpoints para móviles (sidebar fija de 44px no colapsa)

---

## 4. Estado y Almacenamiento (JavaScript)

### 4.1 Claves de localStorage
```javascript
const KEYS = {
  sessions:     'oc_sessions',
  subjects:     'oc_subjects',
  settings:     'oc_settings',
  notes:        'oc_notes',
  stats:        'oc_stats',
  achievements: 'oc_achievements',
  exams:        'oc_exams',
  examNotes:    'oc_exam_notes'
};
```

### 4.2 Funciones de persistencia
```javascript
function load(k, def) { /* JSON.parse o default */ }
function save(k, v)    { /* JSON.stringify */ }
```
- Sin manejo de errores de cuota
- Sin validación de estructura al cargar
- Auto-save de `stats` cada 30 segundos (`setInterval`)
- Save en `beforeunload`

### 4.3 Variables globales mutables
```javascript
let sessions     = load(KEYS.sessions, []);
let subjects     = load(KEYS.subjects, []);
let notes        = load(KEYS.notes, []);
let achievements = load(KEYS.achievements, []);
let settings     = load(KEYS.settings, { /* defaults */ });
let stats        = load(KEYS.stats, { /* defaults */ });
let exams        = load(KEYS.exams, []);
let examNotes    = load(KEYS.examNotes, []);
```

### 4.4 Estado del timer (en memoria)
```javascript
let timer = {
  running: false,
  interval: null,      // setInterval ID
  totalSec: 0,
  remainSec: 0,
  phase: 'focus',      // 'focus' | 'break' | 'longbreak'
  cycle: 0,
  maxCycles: 4,
  preset: 'popular',
  sessionStart: null,  // Date.now() timestamp
  sessionSubject: ''   // subject ID
};
```

### 4.5 Instancias de charts (en memoria)
```javascript
let homeChartInst = null;       // Doughnut del home
let homeChartResizeObs = null;  // ResizeObserver del home chart
let telCharts = {};             // { weekly, subject, trend, radar }
```

---

## 5. Subsistemas Funcionales

### 5.1 Timer / Pomodoro Engine
**Ubicación:** Líneas 2308–2484

- **Presets predefinidos:**
  - Popular: 20/5/15 (focus/break/longBreak)
  - Medium: 40/8/20
  - Extended: 60/10/25
  - Custom: configurado por sliders (5–120, 2–30, 5–45 min)
- **Ciclos:** Configurable 1–10 (default 4)
- **Mecanismo:** `setInterval(..., 1000)` con decremento de `timer.remainSec--`
- **Transiciones:** focus → break (ciclos 1–3), focus → longbreak (ciclo final), break/longbreak → focus
- **Autostart:** Inicia automáticamente el siguiente intervalo con delay de 1500ms
- **Anillo SVG:** r=118, circunferencia=741, `stroke-dashoffset` proporcional al progreso
- **Colores por fase:** accent (focus), green (break), purple (longbreak)

**Problema identificado:** Timer drift por `setInterval` (ver sección de bugs).

### 5.2 Sesiones y Estadísticas
**Ubicación:** Líneas 2487–2532

- `recordSession(minutes)`: Registra sesión, actualiza stats, materia, XP, racha, heatmap
- **Streak:** Se incrementa si `lastStudyDate === yesterday`, se reinicia si hay gap
- **XP:** `minutes * 2` por sesión
- **Focus Score:** `min(100, round(totalMinutes/60*10 + totalSessions*2))`
- **weekData:** Array de 7 posiciones (L–D), se acumula con `stats.weekData[idx] += minutes`
- **Heatmap:** Objeto `{ 'YYYY-MM-DD': totalMinutes }`, se acumula
- **Levels:** Escala fija [0, 500, 1200, 2500, 4500, 7000, 10500, 15000, 21000, 30000, 50000]
- **Ranks:** Novato (0), Constante (5), Élite (15), Sobrecargado (30), Arma Académica (50)

### 5.3 Materias
**Ubicación:** Líneas 2836–2909

- Paleta de 10 colores F1: cyan, red, orange, purple, teal, dark-teal, magenta, blue, dark-red, dark-orange
- 15 iconos emoji: 📐🔬📊⚙️💻🧮🔭📡🧪📚🎯⚡🔧🧠📈
- CRUD: Crear, listar, eliminar (no editar)
- Cada materia acumula `totalMinutes` y `sessions` directamente en su objeto
- **Seed data:** Si `sessions.length===0 && subjects.length===0`, se crean 3 materias demo con datos pre-cargados

### 5.4 Brain Dump
**Ubicación:** Líneas 2913–2987

- Notas con propiedades: `id`, `text`, `timestamp`, `pinned`, `explore`, `completed`
- Filtros: all, pinned, explore, completed
- Quick dump: modal flotante desde la sesión de enfoque
- **Seguridad:** Usa `escapeHtml()` para renderizar texto de notas

### 5.5 Calendario
**Ubicación:** Líneas 2992–3058

- Navegación mensual con cuadrícula de 7 columnas (Lun → Dom)
- Detecta sesiones por comparación de `s.date === dateStr` (formato YYYY-MM-DD)
- Panel de detalle por día (click en celda)
- Stats del mes: sesiones, horas, días activos, racha

### 5.6 Exámenes
**Ubicación:** Líneas 3617–4046

- CRUD completo con formulario lateral sticky
- Tipos: Parcial, Recuperatorio, Final, TP, Entrega, Oral, Quiz, Otro (personalizado)
- Estados: pending, approved, failed (más derived: today-state, past-pending)
- Nota: 0–10 con paso de 0.1
- **Timezone:** Configurable por selector con 20 zonas comunes; default auto-detect
- **Countdown:** Segmentado en Días/Horas/Min/Seg con tick de 1s via `setInterval`
- **Pestaña Historial:** Barra de promedio de notas calculada sobre exámenes calificados
- **Pestaña Notas:** Notas libres vinculadas al módulo de exámenes (no a exámenes individuales)

### 5.7 Configuración y Personalización
**Ubicación:** Líneas 3062–3151

- **Temas F1:** 10 temas con preview de livery, nombre y badge de equipo
- **Fondos de sesión:** 11 opciones (1 "ninguno" + 10 de Unsplash) con preview
- **Toggles:** Animaciones, Brillo, Autostart, Sonido, Citas
- **Audio:** Web Audio API procedural — tonos sintetizados (sine, triangle, square)
  - Eventos: start (ascendente), break (descendente), longbreak (dramático), end (corto), ui (click)
  - Volumen configurable 0–100%
- **Citas:** 18 frases default + personalizadas, rotación cada 5 minutos
- **Logros:** 8 achievements automáticos, verificados al registrar sesión y al renderizar settings

### 5.8 Import/Export
**Ubicación:** Líneas 3153–3428

- **Export:** Envelope JSON versionado `{ version: '1.0.0', appName, exportedAt, data: {...} }`
- **Import:** Validación de estructura en 4 pasos:
  1. Parse JSON
  2. Detect formato (versionado vs legacy)
  3. Validate keys requeridas (sessions, subjects, stats, settings)
  4. Validate tipos de datos (arrays, objects)
- Modal de confirmación transaccional con resumen y warning de versión
- Merge con defaults para campos faltantes
- **No crea backup previo** antes de sobreescribir

### 5.9 Motor Atmosférico (Canvas)
**Ubicación:** Líneas 1986–2145

- **Grilla:** 28 líneas horizontales (alpha creciente) + 40 verticales + ejes de acento
- **Partículas:** 58 partículas con drift, ciclo de vida, fade in/out, respawn desde abajo
- **Resize:** Redibuja grilla + reinicia partículas en `window.resize`
- **Tema:** MutationObserver en `body.class` para redibujar grilla al cambiar tema
- `requestAnimationFrame` para el loop de partículas (no se detiene nunca)

---

## 6. APIs del Navegador Utilizadas

| API | Uso | Consideraciones SSR/Next.js |
|-----|-----|-----------------------------|
| `localStorage` | Persistencia de datos | Solo cliente — necesita `'use client'` |
| `Canvas 2D` | Grilla atmosférica + partículas | Solo cliente — refs |
| `Web Audio API` | Sonidos procedurales | Solo cliente — necesita interacción previa |
| `ResizeObserver` | Redimensionar chart del home | Solo cliente |
| `MutationObserver` | Detectar cambios de tema en body | Solo cliente |
| `requestAnimationFrame` | Loop de partículas | Solo cliente |
| `setInterval` | Timer, countdown exámenes, auto-save | Solo cliente |
| `URL.createObjectURL` | Exportar JSON | Solo cliente |
| `FileReader` | Importar JSON | Solo cliente |
| `Intl.DateTimeFormat` | Detección de timezone | Disponible en Node.js |
| `document.title` | Mostrar timer en pestaña | Solo cliente |

---

## 7. Dependencias Externas

| Dependencia | Versión | CDN | Tamaño aprox. | Uso |
|-------------|---------|-----|---------------|-----|
| Chart.js | 4.4.1 | cdnjs | ~200KB | 5 gráficos (bar, pie, doughnut, line, bar-horizontal) |
| Barlow Condensed | — | Google Fonts | Variable | Tipografía HUD/body |
| IBM Plex Mono | — | Google Fonts | Variable | Tipografía mono |
| Imágenes Unsplash | — | images.unsplash.com | Bajo demanda | 10 fondos de sesión |

---

## 8. Patrones y Anti-Patrones Detectados

### Patrones positivos
- ✅ `escapeHtml()` para sanitizar texto de notas (protección XSS básica)
- ✅ Validación de estructura en importación
- ✅ Envelope versionado para export
- ✅ ResizeObserver debounced para el chart del home
- ✅ MutationObserver para actualizar canvas al cambiar tema
- ✅ Diseño visual coherente y profesional

### Anti-patrones críticos
- ❌ **Timer drift:** `setInterval + remainSec--` en lugar de timestamps reales
- ❌ **Doble fuente de verdad:** `stats.totalMinutes` vs suma de `sessions`, `subjects[i].totalMinutes` vs filtro de sesiones
- ❌ **weekData acumulativa:** `stats.weekData` nunca se reinicia al inicio de semana
- ❌ **Estado global mutable:** Variables `let` globales sin encapsulación
- ❌ **UI acoplada a storage:** Funciones leen/escriben localStorage directamente
- ❌ **innerHTML con datos no sanitizados:** Títulos de exámenes, nombres de materias se insertan sin escape
- ❌ **Sin tipado:** JavaScript sin tipos ni validación en runtime
- ❌ **Charts no se destruyen limpiamente:** Potenciales memory leaks en navegación rápida
- ❌ **requestAnimationFrame infinito:** Las partículas se animan aunque estén fuera de vista
- ❌ **setInterval múltiples:** Contadores de exámenes no se limpian al navegar entre secciones
- ❌ **No hay backup antes de importar:** Riesgo de pérdida de datos

---

## 9. Seguridad

| Riesgo | Severidad | Detalle |
|--------|-----------|---------|
| XSS en exam notes | **MEDIA** | `renderExamNotesList()` usa `${n.text}` directamente en innerHTML (línea 3997) sin `escapeHtml()` |
| XSS en nombres de materia | **MEDIA** | `renderSubjects()` inserta `s.name` en innerHTML sin escape |
| XSS en títulos de examen | **MEDIA** | `exam.title`, `exam.desc` se insertan sin escape en múltiples renders |
| Import sin sanitización profunda | **BAJA** | Se validan tipos pero no contenido individual de strings |
| No hay secrets expuestos | **NINGUNA** | No hay API keys ni tokens |
| localStorage sin cifrado | **BAJA** | Datos de estudio en texto plano (aceptable para esta aplicación) |

---

## 10. Resumen de Funciones Globales

### Navegación
- `nav(page)` — Cambiar página activa

### Timer
- `selectPreset(name, btn)` — Seleccionar preset de pomodoro
- `updateCustom()` — Actualizar sliders personalizados
- `setTimerPhase(phase)` — Configurar fase y duración
- `startTimer()` / `abortTimer()` / `resetTimer()` / `toggleTimer()` — Control del timer
- `phaseComplete()` — Transición automática entre fases
- `updateTimerDisplay()` / `updateTimerRing()` / `updatePlayBtn(playing)` / `updateCycles()` — UI del timer
- `recordSession(minutes)` — Registrar sesión completada
- `updateSessionSubject()` / `populateSubjectSelect()` — UI de selección de materia

### Home
- `renderHome()` — Renderizar dashboard completo
- `renderHomeSubjectChart()` — Chart.js doughnut de distribución
- `renderHomeUpcomingExams()` — Widget de próximos exámenes con countdown live

### Telemetría
- `renderTelemetry()` — Renderizar métricas y charts
- `renderTelCharts()` — 4 charts (weekly bar, subject pie, trend line, sessions bar-h)
- `renderHeatmap()` — 364 celdas CSS Grid
- `calcThisMonthMins()` / `getMostStudiedSubject()` — Cálculos auxiliares

### Materias
- `renderSubjects()` / `openSubjectModal()` / `saveSubject()` / `deleteSubject(id, e)` — CRUD
- `selectColor(c, el)` / `selectIcon(ic, el)` — Selectores del modal

### Brain Dump
- `renderDump()` / `addDumpNote()` / `filterDump(f)` — CRUD y filtros
- `togglePin(id)` / `toggleExplore(id)` / `toggleComplete(id)` / `deleteNote(id)` — Acciones
- `quickDump()` / `saveQuickDump()` — Modal de captura rápida

### Calendario
- `renderCalendar()` / `calPrev()` / `calNext()` / `showCalDay(date)` — Navegación y detalle

### Configuración
- `renderSettings()` / `saveSettings()` / `saveSoundSettings()` / `syncAutostart()` — Gestión
- `applyTheme(themeKey)` / `applyMode(m)` / `applyBackground()` / `selectBg(id)` — Temas y fondos
- `renderCustomQuotesList()` / `addCustomQuote()` / `deleteCustomQuote(idx)` — Citas
- `checkAchievements()` — Verificación de logros

### Datos
- `exportData()` / `triggerImport()` / `handleImportFile(event)` — Export/Import
- `parseAndValidateImport(raw, filename)` / `openImportModal(payload)` / `confirmImport()` — Pipeline de import
- `resetStats()` — Borrar estadísticas

### Audio
- `getAudioCtx()` / `playTone(freq, type, duration, vol, delay)` / `playSound(event)` / `testSound()` — Web Audio API

### Citas
- `getQuotes()` / `rotateQuote()` — Rotación de frases

### Exámenes
- `saveExam()` / `deleteExam(id)` / `editExam(id)` / `cancelExamEdit()` / `clearExamForm()` — CRUD
- `resolveExamStatus(exam)` / `isPastExam(exam)` / `getCountdown(exam)` / `countdownHTML(exam)` — Estado y countdown
- `renderExamsPage()` / `renderExamsUpcoming()` / `renderExamsHistory()` — Renderizado
- `switchExamTab(tab)` — Navegación de pestañas
- `saveExamNotes()` / `deleteExamNote(id)` / `renderExamNotesList()` — Notas de exámenes

### Helpers
- `load(k, def)` / `save(k, v)` — localStorage
- `escapeHtml(t)` / `formatTime(ts)` — Formateo
- `closeModal(id)` / `toast(msg)` — UI general
- `pad2(n)` / `subjectColor(id)` / `subjectName(id)` — Utilidades
- `getSelectedTimezone()` / `nowInTZ()` / `examDateInTZ(exam)` — Timezone
- `populateTimezoneSelect()` — UI de timezone

### Motor Atmosférico
- `drawGrid()` — Canvas de grilla (expuesta globalmente)
- `makeParticle(canvas)` / `initParticles(canvas)` / `animateParticles()` — Sistema de partículas
- `resizeCanvases()` — Redimensionamiento
