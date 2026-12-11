# OVERCLOCK — Modelo de Datos (Fase 0)

> **Fuente:** Código fuente `legacy/overclock_exams.html`, funciones `load()`, `save()`, `recordSession()`, `saveSubject()`, `exportData()`, `confirmImport()`  
> **Fecha:** 2026-11-06

---

## 1. Claves de localStorage

| Clave | Variable JS | Tipo | Descripción |
|-------|-------------|------|-------------|
| `oc_sessions` | `sessions` | `Session[]` | Historial de sesiones de estudio completadas |
| `oc_subjects` | `subjects` | `Subject[]` | Materias de estudio del usuario |
| `oc_settings` | `settings` | `Settings` | Configuración de la aplicación |
| `oc_notes` | `notes` | `DumpNote[]` | Notas de descarga mental |
| `oc_stats` | `stats` | `Stats` | Estadísticas agregadas (fuente redundante) |
| `oc_achievements` | `achievements` | `string[]` | IDs de logros desbloqueados |
| `oc_exams` | `exams` | `Exam[]` | Exámenes / evaluaciones |
| `oc_exam_notes` | `examNotes` | `ExamNote[]` | Notas generales de exámenes |

---

## 2. Entidades del Dominio

### 2.1 Session
```typescript
interface Session {
  id: number;                // Date.now() al momento de registro
  date: string;              // 'YYYY-MM-DD' — new Date().toISOString().split('T')[0]
  minutes: number;           // Duración del preset de focus (no el tiempo real transcurrido)
  subject: string;           // ID de la materia asociada, '' si no hay
  timestamp: string;         // ISO 8601 completo — new Date().toISOString()
}
```

**Origen:** `recordSession()` (línea 2487)
- `id` es `Date.now()` — no es un UUID, puede colisionar en teoría
- `minutes` es siempre `PRESETS[timer.preset].focus` (duración del preset, no el tiempo real)
- `subject` referencia `Subject.id` (string) o cadena vacía

### 2.2 Subject
```typescript
interface Subject {
  id: string;                // Date.now().toString() al momento de creación
  name: string;              // Nombre de la materia (ej: "CÁLCULO III")
  color: string;             // Color hexadecimal de la paleta F1
  icon: string;              // Emoji del selector
  totalMinutes: number;      // Minutos acumulados (calculados en recordSession)
  sessions: number;          // Contador de sesiones (calculado en recordSession)
  createdAt: string;         // ISO 8601
}
```

**Origen:** `saveSubject()` (línea 2892)
- `totalMinutes` y `sessions` son campos pre-calculados que se actualizan en `recordSession()`
- **Riesgo de desincronización:** Si se borra una sesión sin actualizar la materia

### 2.3 Settings
```typescript
interface Settings {
  mode: string;              // Clave del tema (legacy, ahora es igual que `theme`)
  theme: string;             // Clave del tema F1 ('mercedes' | 'ferrari' | ... | 'rb')
  autostart: boolean;        // Autostart del pomodoro
  animations: boolean;       // Animaciones habilitadas
  glow: boolean;             // Efectos de brillo
  selectedBg: string;        // ID del fondo ('none' | 'cyber' | 'city' | ...)
  focusMin: number;          // Minutos de enfoque custom (5–120)
  breakMin: number;          // Minutos de descanso custom (2–30)
  longBreakMin: number;      // Minutos de descanso largo custom (5–45)
  preset: string;            // Preset activo ('popular' | 'medium' | 'extended' | 'custom')
  soundEnabled: boolean;     // Sonidos del sistema
  volume: number;            // Volumen (0.0–1.0)
  showQuotes: boolean;       // Mostrar citas motivacionales
  customQuotes: string[];    // Citas personalizadas del usuario
  lastSubject?: string;      // ID de la última materia seleccionada en el timer
  examTimezone?: string;     // Timezone para exámenes ('auto' | 'America/Argentina/Buenos_Aires' | ...)
}
```

**Origen:** `load(KEYS.settings, {...})` (línea 2169)
- `mode` y `theme` se mantienen sincronizados para compatibilidad hacia atrás
- `lastSubject` se escribe en `updateSessionSubject()` pero no está en el default

### 2.4 Stats
```typescript
interface Stats {
  totalMinutes: number;      // Total de minutos de estudio acumulados
  totalSessions: number;     // Total de sesiones completadas
  streak: number;            // Racha actual en días
  longestStreak?: number;    // Racha más larga histórica
  lastStudyDate: string;     // 'YYYY-MM-DD' del último día de estudio
  xp: number;               // Puntos de experiencia acumulados
  level: number;             // Nivel actual (1–11)
  focusScore: number;        // Puntuación de enfoque (0–100)
  weekData: number[];        // Array [7]: minutos por día de la semana (L=0, D=6)
  heatmap: Record<string, number>;  // { 'YYYY-MM-DD': totalMinutes }
  sessionHistory: any[];     // Declarado pero nunca utilizado
}
```

**Origen:** `load(KEYS.stats, {...})` (línea 2174)

> [!WARNING]
> **weekData es acumulativa sin reinicio.** Los minutos se suman indefinidamente al array posicional. No representa "esta semana" sino "todos los lunes de la historia, todos los martes, etc." La métrica "ESTA SEMANA" en telemetría es incorrecta.

> [!WARNING]
> **Doble fuente de verdad.** `stats.totalMinutes` debería ser `sessions.reduce((a,s) => a+s.minutes, 0)` pero se mantiene como contador incremental. Si se borran sesiones o se importan datos parcialmente, se desincroniza.

### 2.5 DumpNote
```typescript
interface DumpNote {
  id: string;                // Date.now().toString()
  text: string;              // Contenido de la nota
  timestamp: number;         // Date.now() (milisegundos)
  pinned: boolean;           // Nota fijada
  explore: boolean;          // Marcada para explorar después
  completed: boolean;        // Marcada como completada
}
```

### 2.6 Exam
```typescript
interface Exam {
  id: string;                // 'ex_' + Date.now() para nuevos, o ID existente al editar
  title: string;             // Título del examen
  subjectId: string;         // ID de la materia asociada, '' si no hay
  desc: string;              // Descripción corta
  date: string;              // 'YYYY-MM-DD'
  time: string;              // 'HH:MM' o '' si no especificada
  type: string;              // 'Parcial' | 'Recuperatorio' | 'Final' | 'TP' | 'Entrega' | 'Oral' | 'Quiz' | string (personalizado)
  status: string;            // 'pending' | 'approved' | 'failed'
  grade: string | null;      // Nota (ej: '8.5') o null
  createdAt: string;         // ISO 8601 (solo en creación, undefined en edición)
}
```

**Nota sobre `grade`:** Se guarda como string desde `input.value`, pero se parsea como `parseFloat` para cálculos de promedio.

### 2.7 ExamNote
```typescript
interface ExamNote {
  id: string;                // 'en_' + Date.now()
  text: string;              // Contenido de la nota (NO sanitizada en render)
  createdAt: string;         // ISO 8601
}
```

> [!CAUTION]
> `ExamNote.text` se inserta sin `escapeHtml()` en `renderExamNotesList()` (línea 3997). Esto es un vector XSS si se importan datos maliciosos.

### 2.8 Achievement (solo IDs)
```typescript
type AchievementId = 
  | 'first_session'   // 1 sesión
  | 'ten_sessions'    // 10 sesiones
  | 'fifty_sessions'  // 50 sesiones
  | 'streak_3'        // Racha de 3
  | 'streak_7'        // Racha de 7
  | 'hour_10'         // 600 minutos
  | 'subjects_3'      // 3 materias
  | 'dump_10';        // 10 notas

// achievements: AchievementId[]
```

---

## 3. Formato de Exportación

```typescript
interface BackupEnvelope {
  version: '1.0.0';          // Versión del formato
  appName: 'OverClock';      // Identificador de la app
  exportedAt: string;        // ISO 8601
  data: {
    sessions: Session[];
    subjects: Subject[];
    notes: DumpNote[];
    stats: Stats;
    settings: Settings;
    achievements: string[];
    exams: Exam[];
    examNotes: ExamNote[];
  };
}
```

**Formato legacy (pre-v1):**
```typescript
interface LegacyBackup {
  sessions: Session[];
  subjects: Subject[];
  notes: DumpNote[];
  stats: Stats;
  settings: Settings;
  achievements: string[];
  exported?: string;         // Fecha de exportación
}
```

El import detecta automáticamente ambos formatos.

---

## 4. Relaciones entre Entidades

```
Sessions ←──────── Subject (via session.subject = subject.id)
    │
    ├─→ Stats (totalMinutes, totalSessions, weekData, heatmap, xp, streak)
    │   [REDUNDANTE: debería calcularse de Sessions]
    │
    └─→ Subject.totalMinutes, Subject.sessions
        [REDUNDANTE: debería calcularse de Sessions]

Exams ←──────────── Subject (via exam.subjectId = subject.id)
ExamNotes           [No vinculadas a exámenes individuales]

DumpNotes           [Independientes]
Achievements        [Derivados de Stats + Subjects + Notes]
Settings            [Independientes]
```

---

## 5. Datos Derivados (No Persistidos)

| Dato | Cómo se calcula | Dónde se usa |
|------|-----------------|--------------|
| Promedio de sesión | `totalMinutes / totalSessions` | Telemetría |
| Minutos este mes | `sessions.filter(mes actual).reduce(sum)` | Telemetría, Calendario |
| Materia más estudiada | `subjects.reduce(max totalMinutes)` | Telemetría |
| Ciclos completados | `totalSessions / 4` | Telemetría |
| Días activos | `Object.keys(heatmap).filter(v>0).length` | Telemetría |
| Momentum | `min(10, floor(totalSessions/2))` | Dashboard |
| Rank | Lookup en tabla de umbrales | Dashboard |
| XP progress % | `(xp - levelMin) / (levelMax - levelMin) * 100` | Dashboard |
| Exam countdown | `examDate - now` en segundos | Dashboard, Exams |
| Exam status | Derivado de `exam.status` + fecha vs now | Dashboard, Exams |
| Grade average | `graded.reduce(sum grade) / graded.length` | Exams History |

---

## 6. Presets Hardcoded

### Timer Presets
| Preset | Focus | Break | Long Break |
|--------|-------|-------|------------|
| Popular | 20 min | 5 min | 15 min |
| Medium | 40 min | 8 min | 20 min |
| Extended | 60 min | 10 min | 25 min |
| Custom | User-defined | User-defined | User-defined |

### XP Level Thresholds
| Level | XP Required |
|-------|-------------|
| 1 | 0 |
| 2 | 500 |
| 3 | 1200 |
| 4 | 2500 |
| 5 | 4500 |
| 6 | 7000 |
| 7 | 10500 |
| 8 | 15000 |
| 9 | 21000 |
| 10 | 30000 |
| 11 | 50000 |

### Rank Thresholds (por total de sesiones)
| Rank | Min Sessions |
|------|-------------|
| NOVATO | 0 |
| CONSTANTE | 5 |
| ÉLITE | 15 |
| SOBRECARGADO | 30 |
| ARMA ACADÉMICA | 50 |

### Subject Colors (10)
```
#00e5ff, #ef1a2d, #ff8000, #b052ff, #00d2be,
#008f7a, #ff0055, #00a3cc, #a8101e, #e67300
```

### Subject Icons (15)
```
📐 🔬 📊 ⚙️ 💻 🧮 🔭 📡 🧪 📚 🎯 ⚡ 🔧 🧠 📈
```

### Background Options (11)
| ID | Label | Fuente |
|----|-------|--------|
| none | NINGUNO | — |
| cyber | LLUVIA CYBER | Unsplash |
| city | CIUDAD NEÓN | Unsplash |
| space | ESPACIO PROFUNDO | Unsplash |
| dark | ACADEMIA OSCURA | Unsplash |
| forest | BOSQUE NOCTURNO | Unsplash |
| mountain | MONTAÑA | Unsplash |
| rain | LLUVIA URBANA | Unsplash |
| desk | ESCRITORIO LOFI | Unsplash |
| cockpit | CABINA TÁCTICA | Unsplash |
| library | BIBLIOTECA | Unsplash |
| neon | CALLE NEÓN | Unsplash |

### Timezones (20 comunes)
```
America/Argentina/Buenos_Aires, America/Bogota, America/Lima, America/Santiago,
America/Mexico_City, America/New_York, America/Chicago, America/Denver, 
America/Los_Angeles, Europe/Madrid, Europe/London, Europe/Berlin, Europe/Paris,
Europe/Rome, Asia/Tokyo, Asia/Shanghai, Asia/Kolkata, Australia/Sydney,
Pacific/Auckland, UTC
```
