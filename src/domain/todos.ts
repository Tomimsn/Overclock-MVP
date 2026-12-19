/**
 * Pure personal To-Do domain operations, filtering, sorting, and Brain Dump conversion.
 *
 * Designed for single-pass O(n) derivations and predictable, deterministic behavior.
 */
import type {
  DumpNote,
  TodoPriority,
  TodoStatus,
  TodoTask,
  TodoViewFilter,
} from './types';

export const TODO_PRIORITIES: readonly { id: TodoPriority; label: string }[] = [
  { id: 'high', label: 'ALTA' },
  { id: 'normal', label: 'NORMAL' },
  { id: 'low', label: 'BAJA' },
] as const;

export const TODO_VIEWS: readonly { id: TodoViewFilter; label: string }[] = [
  { id: 'all', label: 'TODAS' },
  { id: 'today', label: 'HOY' },
  { id: 'upcoming', label: 'PRÓXIMAS' },
  { id: 'completed', label: 'COMPLETADAS' },
] as const;

const PRIORITY_RANK: Record<TodoPriority, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface CreateTodoInput {
  title: string;
  description?: string;
  dueDate?: string;
  priority?: TodoPriority;
  subjectId?: string;
  sourceDumpNoteId?: string;
}

export interface UpdateTodoInput {
  title?: string;
  description?: string;
  dueDate?: string;
  priority?: TodoPriority;
  subjectId?: string;
  status?: TodoStatus;
}

export function sanitizeDueDate(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  return DATE_KEY_RE.test(trimmed) ? trimmed : '';
}

export function createTodoTask(
  input: CreateTodoInput,
  nowIso: string = new Date().toISOString(),
  id?: string,
): TodoTask | null {
  const title = input.title.trim().slice(0, 200);
  if (!title) return null;

  const description = (input.description ?? '').trim().slice(0, 2000);
  const dueDate = sanitizeDueDate(input.dueDate);
  const priority: TodoPriority =
    input.priority === 'low' || input.priority === 'high' ? input.priority : 'normal';
  const subjectId = (input.subjectId ?? '').trim();

  return {
    id: id ?? `td_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title,
    description,
    dueDate,
    priority,
    status: 'pending',
    subjectId,
    createdAt: nowIso,
    updatedAt: nowIso,
    completedAt: null,
    ...(input.sourceDumpNoteId ? { sourceDumpNoteId: input.sourceDumpNoteId } : {}),
  };
}

export function updateTodoTask(
  task: TodoTask,
  patch: UpdateTodoInput,
  nowIso: string = new Date().toISOString(),
): TodoTask {
  const nextTitle =
    patch.title !== undefined ? patch.title.trim().slice(0, 200) || task.title : task.title;
  const nextDescription =
    patch.description !== undefined
      ? patch.description.trim().slice(0, 2000)
      : task.description;
  const nextDueDate =
    patch.dueDate !== undefined ? sanitizeDueDate(patch.dueDate) : task.dueDate;
  const nextPriority = patch.priority ?? task.priority;
  const nextSubjectId =
    patch.subjectId !== undefined ? patch.subjectId.trim() : task.subjectId;
  const nextStatus = patch.status ?? task.status;

  let nextCompletedAt = task.completedAt;
  if (nextStatus === 'completed' && task.status !== 'completed') {
    nextCompletedAt = nowIso;
  } else if (nextStatus === 'pending') {
    nextCompletedAt = null;
  }

  return {
    ...task,
    title: nextTitle,
    description: nextDescription,
    dueDate: nextDueDate,
    priority: nextPriority,
    subjectId: nextSubjectId,
    status: nextStatus,
    updatedAt: nowIso,
    completedAt: nextCompletedAt,
  };
}

export function toggleTodoTaskStatus(
  task: TodoTask,
  nowIso: string = new Date().toISOString(),
): TodoTask {
  const nextStatus: TodoStatus = task.status === 'completed' ? 'pending' : 'completed';
  return updateTodoTask(task, { status: nextStatus }, nowIso);
}

/** Finds an existing task already created from the given Brain Dump note id. */
export function findTaskBySourceDumpNoteId(
  todos: TodoTask[],
  dumpNoteId: string,
): TodoTask | undefined {
  if (!dumpNoteId) return undefined;
  return todos.find((t) => t.sourceDumpNoteId === dumpNoteId);
}

/**
 * Builds a clean To-Do creation payload from a Brain Dump entry, preserving
 * both short single-line ideas and longer / multi-line thoughts without data loss.
 */
export function buildTodoInputFromDumpNote(note: DumpNote): CreateTodoInput {
  const raw = note.text.trim();
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    return {
      title: lines[0].slice(0, 160),
      description: lines.slice(1).join('\n').slice(0, 2000),
      priority: note.pinned ? 'high' : 'normal',
      sourceDumpNoteId: note.id,
    };
  }

  if (raw.length > 140) {
    return {
      title: `${raw.slice(0, 120).trimEnd()}…`,
      description: raw.slice(0, 2000),
      priority: note.pinned ? 'high' : 'normal',
      sourceDumpNoteId: note.id,
    };
  }

  return {
    title: raw,
    description: '',
    priority: note.pinned ? 'high' : 'normal',
    sourceDumpNoteId: note.id,
  };
}

export interface TodoCounts {
  all: number;
  pending: number;
  today: number;
  upcoming: number;
  completed: number;
  overdue: number;
}

/** Single-pass O(n) counter across all To-Do views. */
export function deriveTodoCounts(todos: TodoTask[], todayKey: string): TodoCounts {
  let pending = 0;
  let today = 0;
  let upcoming = 0;
  let completed = 0;
  let overdue = 0;

  for (const t of todos) {
    if (t.status === 'completed') {
      completed += 1;
      continue;
    }
    pending += 1;
    if (t.dueDate) {
      if (t.dueDate === todayKey) {
        today += 1;
      } else if (t.dueDate > todayKey) {
        upcoming += 1;
      } else {
        overdue += 1;
      }
    }
  }

  return {
    all: todos.length,
    pending,
    today,
    upcoming,
    completed,
    overdue,
  };
}

export interface TodoFilterOptions {
  view: TodoViewFilter;
  todayKey: string;
  subjectId?: string;
  priority?: TodoPriority | 'all';
  query?: string;
}

/** Deterministic view filtering & priority/dueDate sorting. */
export function filterAndSortTodos(
  todos: TodoTask[],
  options: TodoFilterOptions,
): TodoTask[] {
  const { view, todayKey, subjectId = 'all', priority = 'all', query = '' } = options;
  const q = query.trim().toLowerCase();

  const filtered = todos.filter((t) => {
    if (view === 'completed') {
      if (t.status !== 'completed') return false;
    } else if (view === 'today') {
      if (t.status !== 'pending' || t.dueDate !== todayKey) return false;
    } else if (view === 'upcoming') {
      if (t.status !== 'pending' || !t.dueDate || t.dueDate <= todayKey) return false;
    }

    if (subjectId !== 'all') {
      if (subjectId === 'none') {
        if (t.subjectId !== '') return false;
      } else if (t.subjectId !== subjectId) {
        return false;
      }
    }

    if (priority !== 'all' && t.priority !== priority) {
      return false;
    }

    if (q) {
      const matchTitle = t.title.toLowerCase().includes(q);
      const matchDesc = t.description.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc) return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    if (view === 'completed') {
      const aDone = a.completedAt ?? a.updatedAt;
      const bDone = b.completedAt ?? b.updatedAt;
      return bDone.localeCompare(aDone);
    }

    // Pending tasks always precede completed tasks in 'all' view
    if (a.status !== b.status) {
      return a.status === 'pending' ? -1 : 1;
    }

    // Upcoming view sorts chronologically first by due date
    if (view === 'upcoming' && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }

    // Priority order: high -> normal -> low
    const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (pDiff !== 0) return pDiff;

    // Tasks with due dates before tasks without, earliest first
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }

    // Newest created first
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function isTodoOverdue(task: TodoTask, todayKey: string): boolean {
  return task.status === 'pending' && Boolean(task.dueDate) && task.dueDate < todayKey;
}
