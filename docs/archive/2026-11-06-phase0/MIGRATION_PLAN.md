# OVERCLOCK — Plan de Migración (Fase 0)

> **Fecha:** 2026-11-06  
> **Stack destino:** Next.js + React + TypeScript + Tailwind CSS + Chart.js + Vitest  
> **Principio rector:** Misma aplicación, mejor ingeniería

---

## 1. Arquitectura Objetivo

```
overclock/
├── legacy/                        # Archivo fuente original (referencia)
│   └── overclock_exams.html
├── docs/                          # Documentación técnica
│   ├── AUDIT.md
│   ├── DATA_MODEL.md
│   ├── MIGRATION_PLAN.md
│   ├── BEHAVIORAL_CHECKLIST.md
│   ├── BUG_AUDIT.md
│   └── PROJECT_STATE.md
├── src/
│   ├── app/                       # Next.js App Router
│   │   ├── layout.tsx             # Shell: fuentes, sidebar, motor atmosférico
│   │   ├── page.tsx               # Centro de Mando (Dashboard)
│   │   ├── session/page.tsx       # Sesión de Enfoque (Hero Timer)
│   │   ├── telemetry/page.tsx     # Panel de Telemetría
│   │   ├── subjects/page.tsx      # Gestión de Materias
│   │   ├── dump/page.tsx          # Descarga Mental
│   │   ├── calendar/page.tsx      # Calendario de Estudio
│   │   ├── exams/page.tsx         # Exámenes / Evaluaciones
│   │   ├── settings/page.tsx      # Configuración del Sistema
│   │   └── globals.css            # Tokens de diseño, temas F1, estilos base
│   │
│   ├── domain/                    # Núcleo puro (sin React, sin DOM)
│   │   ├── models/                # Tipos TypeScript
│   │   │   ├── session.ts
│   │   │   ├── subject.ts
│   │   │   ├── exam.ts
│   │   │   ├── dump-note.ts
│   │   │   ├── settings.ts
│   │   │   ├── stats.ts           # Solo tipos derivados, no Stats persistido
│   │   │   └── achievement.ts
│   │   ├── calculations/          # Funciones puras
│   │   │   ├── stats.ts           # calculateTotalMinutes, calculateStreak, etc.
│   │   │   ├── timer.ts           # Cálculos de timer basados en timestamps
│   │   │   ├── xp.ts              # XP, level, rank, focusScore
│   │   │   ├── week.ts            # getWeekRange, getWeekMinutes
│   │   │   ├── heatmap.ts         # buildHeatmap desde sessions
│   │   │   └── exam-status.ts     # resolveExamStatus, getCountdown
│   │   └── schemas/               # Zod schemas
│   │       ├── session.schema.ts
│   │       ├── subject.schema.ts
│   │       ├── exam.schema.ts
│   │       ├── settings.schema.ts
│   │       └── backup.schema.ts   # Import/export envelope
│   │
│   ├── storage/                   # Capa de persistencia aislada
│   │   ├── keys.ts                # Constantes 'oc_*'
│   │   ├── repository.ts          # Interface del repositorio
│   │   └── local-storage.ts       # Implementación con localStorage
│   │
│   ├── services/                  # Servicios de plataforma
│   │   ├── audio.ts               # Web Audio API procedural
│   │   ├── timezone.ts            # Utilidades de fecha y zona horaria
│   │   └── quotes.ts              # Gestión de citas motivacionales
│   │
│   ├── hooks/                     # Custom hooks de React
│   │   ├── use-timer.ts           # Motor del timer basado en timestamps
│   │   ├── use-sessions.ts        # CRUD + estadísticas derivadas reactivas
│   │   ├── use-subjects.ts        # CRUD de materias
│   │   ├── use-exams.ts           # CRUD y countdown de exámenes
│   │   ├── use-dump.ts            # CRUD de notas
│   │   ├── use-settings.ts        # Configuración persistida
│   │   ├── use-theme.ts           # Control de los 10 temas F1
│   │   ├── use-achievements.ts    # Verificación reactiva de logros
│   │   └── use-hydrated.ts        # Guard para hidratación segura
│   │
│   ├── components/                # Componentes de UI
│   │   ├── ui/                    # Primitivos reutilizables
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx / Panel.tsx / StatCard.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Tag.tsx
│   │   │   ├── Toggle.tsx
│   │   │   ├── ProgressBar.tsx
│   │   │   ├── Toast.tsx
│   │   │   └── Input.tsx / Select.tsx
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── HudHeader.tsx
│   │   │   └── PageShell.tsx
│   │   ├── charts/
│   │   │   ├── SubjectDoughnut.tsx
│   │   │   ├── WeeklyBarChart.tsx
│   │   │   ├── TrendLineChart.tsx
│   │   │   ├── SessionsBySubjectChart.tsx
│   │   │   └── SubjectPieChart.tsx
│   │   ├── visual-engine/         # Motor atmosférico aislado
│   │   │   ├── AtmosphericRoot.tsx
│   │   │   ├── TelemetryGrid.tsx   # Canvas grid
│   │   │   ├── ParticleField.tsx   # Canvas partículas
│   │   │   └── ScanLine.tsx        # CSS scan line
│   │   ├── timer/
│   │   │   ├── TimerRing.tsx
│   │   │   ├── TimerDisplay.tsx
│   │   │   ├── TimerControls.tsx
│   │   │   ├── PresetSelector.tsx
│   │   │   └── CycleIndicator.tsx
│   │   ├── home/
│   │   │   ├── MomentumBar.tsx
│   │   │   ├── RankBadge.tsx
│   │   │   ├── RecentSessions.tsx
│   │   │   ├── UpcomingExamsWidget.tsx
│   │   │   └── WeekMiniChart.tsx
│   │   ├── telemetry/
│   │   │   ├── GaugeCards.tsx
│   │   │   └── Heatmap.tsx
│   │   ├── subjects/
│   │   │   ├── SubjectCard.tsx
│   │   │   └── SubjectModal.tsx
│   │   ├── dump/
│   │   │   ├── DumpItem.tsx
│   │   │   ├── DumpFilters.tsx
│   │   │   └── QuickDumpModal.tsx
│   │   ├── calendar/
│   │   │   ├── CalendarGrid.tsx
│   │   │   └── DayDetail.tsx
│   │   ├── exams/
│   │   │   ├── ExamListItem.tsx
│   │   │   ├── ExamForm.tsx
│   │   │   ├── ExamCountdown.tsx
│   │   │   ├── ExamTabs.tsx
│   │   │   └── GradeAverage.tsx
│   │   └── settings/
│   │       ├── ThemeGrid.tsx
│   │       ├── BackgroundSelector.tsx
│   │       ├── SoundSettings.tsx
│   │       ├── QuoteManager.tsx
│   │       ├── AchievementsList.tsx
│   │       ├── TimezoneSelector.tsx
│   │       └── DataManager.tsx
│   │
│   └── lib/                       # Utilidades compartidas
│       ├── cn.ts                  # Tailwind class merge utility
│       ├── constants.ts           # Presets, XP levels, ranks, etc.
│       └── format.ts              # Formateo de tiempo, fechas, números
│
├── __tests__/                     # Tests
│   ├── domain/                    # Unit tests de lógica pura
│   ├── hooks/                     # Tests de hooks con React Testing Library
│   ├── components/                # Tests de componentes
│   └── e2e/                       # Playwright tests
│
├── tailwind.config.ts
├── next.config.js
├── tsconfig.json
├── vitest.config.ts
├── package.json
└── README.md
```

---

## 2. Decisiones Arquitectónicas

### 2.1 Eliminación de `Stats` como entidad persistida

**Decisión:** `Stats` deja de ser un objeto almacenado en localStorage. Todas las estadísticas se derivan de `sessions[]`.

**Por qué:** La doble fuente de verdad es la causa raíz de los bugs de desincronización entre totales del dashboard, tarjetas de materias y gráficos de telemetría.

**Cómo:**
```typescript
// Antes (original): estado persistido mutable
stats.totalMinutes += minutes;
stats.weekData[idx] += minutes;

// Después (migración): funciones puras derivadas
function calculateTotalMinutes(sessions: Session[]): number {
  return sessions.reduce((sum, s) => sum + s.minutes, 0);
}

function calculateWeekMinutes(sessions: Session[], weekStart: Date): number[] {
  // Filtra sesiones de la semana actual, agrupa por día
}
```

**Datos persistidos que se eliminan:** `totalMinutes`, `totalSessions`, `weekData`, `heatmap`, `focusScore`, `sessionHistory`.

**Datos que siguen persistidos:** `streak`, `longestStreak`, `lastStudyDate`, `xp`, `level` (porque dependen del orden histórico y no se pueden recalcular fácilmente sin timestamps de sesiones anteriores a la migración).

### 2.2 Timer basado en timestamps

**Decisión:** El timer usará `Date.now()` para calcular el tiempo restante.

**Cómo:**
```typescript
// Estado del timer
interface TimerState {
  endTime: number | null;      // Date.now() + remaining ms
  pausedRemaining: number | null; // ms restantes al pausar
  phase: 'focus' | 'break' | 'longbreak';
  cycle: number;
}

// En el tick (requestAnimationFrame o setInterval para display)
const remaining = Math.max(0, endTime - Date.now());
```

### 2.3 Tailwind CSS + CSS Custom Properties

**Decisión:** Usaremos Tailwind CSS para layout y utilidades, manteniendo las CSS Custom Properties para los 10 temas F1.

**Por qué:** Los temas F1 requieren ~40 variables por tema que se alternan por clase en `<body>`. Tailwind mapea estas variables en su config:
```typescript
// tailwind.config.ts
theme: {
  extend: {
    colors: {
      accent: 'var(--accent)',
      bg: 'var(--bg)',
      // ...
    }
  }
}
```

### 2.4 Componentes `'use client'` delimitados

**Decisión:** Las páginas en `app/` serán server components estáticos cuando sea posible, con bloques `'use client'` explícitos para los componentes que acceden a localStorage, canvas, audio, o timers.

**En la práctica:** Dado que OVERCLOCK es 100% local-first y toda la data viene de localStorage, la mayoría de componentes con datos serán client components. Los server components serán principalmente layouts y wrappers estáticos.

### 2.5 Compatibilidad de datos al 100% en Fase 4

**Decisión:** La capa de persistencia leerá las claves `oc_*` existentes y mantendrá el mismo formato de datos para que un usuario pueda alternar entre la versión original y la nueva sin pérdida.

---

## 3. Plan de Fases

### Fase 0 — Auditoría Técnica ✅
- [x] Inspeccionar HTML/CSS/JS completo
- [x] Generar `docs/AUDIT.md`
- [x] Generar `docs/DATA_MODEL.md`
- [x] Generar `docs/MIGRATION_PLAN.md`
- [x] Generar `docs/BEHAVIORAL_CHECKLIST.md`

### Fase 0.5 — Auditoría de Bugs
- [ ] Auditar cálculos de estadísticas
- [ ] Auditar timer
- [ ] Auditar import/export
- [ ] Auditar seguridad (XSS)
- [ ] Auditar timezone handling
- [ ] Generar `docs/BUG_AUDIT.md`

### Fase 1 — Foundation (Next.js)
- [ ] Crear proyecto Next.js con TypeScript
- [ ] Configurar Tailwind CSS
- [ ] Configurar fuentes (Barlow Condensed, IBM Plex Mono)
- [ ] Crear layout base con sidebar estática
- [ ] Crear las 8 rutas vacías
- [ ] Verificar que compila y corre

### Fase 2 — Design System
- [ ] Migrar variables CSS de los 10 temas F1
- [ ] Crear componentes primitivos: Button, Card, Panel, StatCard, Tag, Toggle, Modal, Toast, ProgressBar, Input
- [ ] Implementar sistema de temas (clase en body + variables)
- [ ] Verificar visual match con capturas originales

### Fase 3 — Domain Model
- [ ] Definir tipos TypeScript para todas las entidades
- [ ] Crear schemas Zod para validación
- [ ] Definir constantes (presets, XP levels, ranks, colors, icons)
- [ ] Tests unitarios de schemas

### Fase 4 — Persistence Layer
- [ ] Crear interface `Repository`
- [ ] Implementar `LocalStorageRepository`
- [ ] Mantener claves `oc_*` para compatibilidad
- [ ] Crear hook `useHydrated()` para seguridad SSR
- [ ] Tests unitarios de serialización/deserialización

### Fase 5 — Platform Services
- [ ] AudioService (Web Audio API procedural)
- [ ] TimezoneService (utilidades de fecha)
- [ ] QuoteService (rotación de citas)
- [ ] Tests unitarios

### Fase 6 — Business Logic
- [ ] Funciones de cálculo de estadísticas (desde sessions)
- [ ] Cálculo de semana correcta (lunes → domingo)
- [ ] Heatmap desde sessions
- [ ] XP, level, rank, focus score
- [ ] Streak
- [ ] Timer (timestamps)
- [ ] Estado de exámenes y countdown
- [ ] Import validation
- [ ] Tests unitarios exhaustivos

### Fase 7 — Application State
- [ ] Hooks: useTimer, useSessions, useSubjects, useExams, useDump, useSettings, useTheme, useAchievements
- [ ] Context donde sea necesario (settings/theme global)
- [ ] Tests de hooks

### Fase 8 — Subjects
- [ ] SubjectCard, SubjectModal
- [ ] Página de materias
- [ ] Manejo de referencias huérfanas
- [ ] Tests

### Fase 9 — Focus / Timer
- [ ] TimerRing SVG, TimerDisplay, TimerControls
- [ ] PresetSelector dropdown
- [ ] CycleIndicator
- [ ] QuoteBar
- [ ] SessionObjective
- [ ] Fondo de sesión
- [ ] Integración con audio
- [ ] Tests de transiciones de estado

### Fase 10 — Sessions / Telemetry
- [ ] GaugeCards (6 métricas)
- [ ] Charts: WeeklyBar, SubjectPie, TrendLine, SessionsBySubject
- [ ] Heatmap (52 columnas)
- [ ] Corrección del bug "Esta semana"
- [ ] Tooltip informativo en chart de distribución
- [ ] Tests

### Fase 11 — Dashboard / Home
- [ ] Integración de widgets
- [ ] MomentumBar, RankBadge, XP progress
- [ ] RecentSessions
- [ ] WeekMiniChart
- [ ] SubjectDoughnut
- [ ] UpcomingExamsWidget con countdown live
- [ ] Tests

### Fase 12 — Dump / Calendar
- [ ] DumpItem, filtros, quick dump
- [ ] CalendarGrid, navegación mensual
- [ ] DayDetail
- [ ] Tests

### Fase 13 — Exams
- [ ] ExamForm, ExamListItem, ExamCountdown
- [ ] Tabs: Próximos, Historial, Notas
- [ ] GradeAverage
- [ ] Timezone handling
- [ ] Tests de timezone edge cases

### Fase 14 — Settings / Import / Export
- [ ] ThemeGrid, BackgroundSelector
- [ ] SoundSettings, QuoteManager
- [ ] AchievementsList
- [ ] TimezoneSelector
- [ ] DataManager (export/import/reset)
- [ ] Import modal con validación Zod
- [ ] Tests

### Fase 15 — Visual Engine
- [ ] AtmosphericRoot container
- [ ] TelemetryGrid (canvas)
- [ ] ParticleField (canvas)
- [ ] ScanLine (CSS)
- [ ] Fog volumes (CSS)
- [ ] Vignette (CSS)
- [ ] Performance: pausa cuando no visible
- [ ] Tests de lifecycle

### Fase 16 — PWA (Opcional)
- [ ] Evaluar necesidad
- [ ] Manifest + icons
- [ ] Service worker básico

### Fase 17 — QA Final
- [ ] Regresión completa de todas las features
- [ ] E2E tests con Playwright
- [ ] Performance audit
- [ ] Accessibility review
- [ ] Security review
- [ ] Build de producción
- [ ] Documentación final

---

## 4. Dependencias del Proyecto

### Producción
```
next
react
react-dom
chart.js
react-chartjs-2
lucide-react
zod
```

### Desarrollo
```
typescript
@types/react
@types/react-dom
tailwindcss
postcss
autoprefixer
vitest
@testing-library/react
@testing-library/jest-dom
@testing-library/user-event
jsdom
playwright (opcional, para E2E)
```

### NO incluir
- Redux / Zustand / Jotai (innecesario para esta escala)
- Base de datos (local-first)
- Backend / API routes (no requerido)
- Docker (innecesario)
- ESLint + Prettier (se evalúa, pero no es requisito inicial)

---

## 5. Criterios de Aceptación Global

1. La aplicación compila sin errores TypeScript
2. Todas las funciones del original están presentes
3. Los datos existentes en localStorage son legibles
4. Los datos exportados del original se importan correctamente
5. La identidad visual F1 se preserva
6. El timer es preciso (basado en timestamps)
7. "Esta semana" muestra la semana calendario correcta
8. Las estadísticas son consistentes (derivadas de sessions)
9. No hay innerHTML sin sanitizar
10. Los tests pasan
