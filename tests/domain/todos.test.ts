import { describe, expect, it } from 'vitest';
import {
  buildTodoInputFromDumpNote,
  createTodoTask,
  deriveTodoCounts,
  filterAndSortTodos,
  findTaskBySourceDumpNoteId,
  isTodoOverdue,
  toggleTodoTaskStatus,
  updateTodoTask,
} from '@/domain/todos';
import type { DumpNote, TodoTask } from '@/domain/types';

const TODAY = '2026-12-18';
const YESTERDAY = '2026-12-17';
const TOMORROW = '2026-12-19';
const NEXT_WEEK = '2026-12-25';

describe('Personal To-Do domain operations & Brain Dump conversion', () => {
  it('creates, updates, completes, and reopens tasks with valid timestamps', () => {
    const created = createTodoTask(
      {
        title: 'Resolver guía de Álgebra',
        description: 'Ejercicios 1 al 10',
        dueDate: TODAY,
        priority: 'high',
        subjectId: 'subj_1',
      },
      '2026-12-18T10:00:00.000Z',
      'td_1',
    );
    expect(created).not.toBeNull();
    if (!created) return;

    expect(created.status).toBe('pending');
    expect(created.completedAt).toBeNull();
    expect(created.priority).toBe('high');
    expect(created.subjectId).toBe('subj_1');

    // Edit preserves createdAt and updates updatedAt
    const edited = updateTodoTask(
      created,
      { title: 'Resolver guía completa', priority: 'normal', dueDate: TOMORROW },
      '2026-12-18T11:00:00.000Z',
    );
    expect(edited.createdAt).toBe('2026-12-18T10:00:00.000Z');
    expect(edited.updatedAt).toBe('2026-12-18T11:00:00.000Z');
    expect(edited.title).toBe('Resolver guía completa');
    expect(edited.dueDate).toBe(TOMORROW);

    // Complete -> sets status & completedAt
    const completed = toggleTodoTaskStatus(edited, '2026-12-18T12:00:00.000Z');
    expect(completed.status).toBe('completed');
    expect(completed.completedAt).toBe('2026-12-18T12:00:00.000Z');

    // Reopen -> clears completedAt
    const reopened = toggleTodoTaskStatus(completed, '2026-12-18T13:00:00.000Z');
    expect(reopened.status).toBe('pending');
    expect(reopened.completedAt).toBeNull();

    // Blank title is rejected
    expect(createTodoTask({ title: '   ' })).toBeNull();
  });

  it('filters All / Today / Upcoming / Completed views, priorities, subjects, and detects overdue tasks', () => {
    const tToday = createTodoTask(
      { title: 'Hoy alta', dueDate: TODAY, priority: 'high', subjectId: 's1' },
      '2026-12-18T08:00:00Z',
      't_today',
    )!;
    const tOverdue = createTodoTask(
      { title: 'Vencida', dueDate: YESTERDAY, priority: 'normal', subjectId: 's1' },
      '2026-12-17T08:00:00Z',
      't_overdue',
    )!;
    const tUpcoming1 = createTodoTask(
      { title: 'Mañana', dueDate: TOMORROW, priority: 'low', subjectId: 's2' },
      '2026-12-18T08:30:00Z',
      't_up1',
    )!;
    const tUpcoming2 = createTodoTask(
      { title: 'Semana próxima', dueDate: NEXT_WEEK, priority: 'high', subjectId: '' },
      '2026-12-18T08:40:00Z',
      't_up2',
    )!;
    const tDone = toggleTodoTaskStatus(
      createTodoTask(
        { title: 'Terminada', dueDate: TODAY, priority: 'normal', subjectId: 's1' },
        '2026-12-18T07:00:00Z',
        't_done',
      )!,
      '2026-12-18T09:00:00Z',
    );

    const all = [tUpcoming1, tDone, tOverdue, tToday, tUpcoming2];

    const counts = deriveTodoCounts(all, TODAY);
    expect(counts).toEqual({
      all: 5,
      pending: 4,
      today: 1,
      upcoming: 2,
      completed: 1,
      overdue: 1,
    });

    expect(isTodoOverdue(tOverdue, TODAY)).toBe(true);
    expect(isTodoOverdue(tToday, TODAY)).toBe(false);
    expect(isTodoOverdue(tDone, TODAY)).toBe(false);

    // Today view
    expect(filterAndSortTodos(all, { view: 'today', todayKey: TODAY }).map((t) => t.id)).toEqual([
      't_today',
    ]);

    // Upcoming view sorts chronologically ascending
    expect(filterAndSortTodos(all, { view: 'upcoming', todayKey: TODAY }).map((t) => t.id)).toEqual([
      't_up1',
      't_up2',
    ]);

    // Completed view
    expect(filterAndSortTodos(all, { view: 'completed', todayKey: TODAY }).map((t) => t.id)).toEqual([
      't_done',
    ]);

    // All view places pending high-priority first, completed last
    const allSorted = filterAndSortTodos(all, { view: 'all', todayKey: TODAY }).map((t) => t.id);
    expect(allSorted[0]).toBe('t_today');
    expect(allSorted[allSorted.length - 1]).toBe('t_done');

    // Subject filter
    expect(
      filterAndSortTodos(all, { view: 'all', todayKey: TODAY, subjectId: 's2' }).map((t) => t.id),
    ).toEqual(['t_up1']);
  });

  it('converts Brain Dump notes cleanly (short, multiline, long) and detects existing conversions', () => {
    const shortNote: DumpNote = {
      id: 'dump_1',
      text: 'Preparar resumen de sistemas operativos',
      timestamp: Date.UTC(2026, 11, 18),
      pinned: true,
      explore: false,
      completed: false,
    };
    const input1 = buildTodoInputFromDumpNote(shortNote);
    expect(input1.title).toBe('Preparar resumen de sistemas operativos');
    expect(input1.description).toBe('');
    expect(input1.priority).toBe('high'); // pinned note carries high priority cue
    expect(input1.sourceDumpNoteId).toBe('dump_1');

    const multilineNote: DumpNote = {
      id: 'dump_2',
      text: 'Estudiar parcial\nCapítulo 3\nHacer ejercicios de memoria virtual',
      timestamp: Date.UTC(2026, 11, 18),
      pinned: false,
      explore: false,
      completed: false,
    };
    const input2 = buildTodoInputFromDumpNote(multilineNote);
    expect(input2.title).toBe('Estudiar parcial');
    expect(input2.description).toBe('Capítulo 3\nHacer ejercicios de memoria virtual');
    expect(input2.priority).toBe('normal');

    const task = createTodoTask(input1, '2026-12-18T10:00:00Z', 'td_from_dump')!;
    expect(findTaskBySourceDumpNoteId([task], 'dump_1')?.id).toBe('td_from_dump');
    expect(findTaskBySourceDumpNoteId([task], 'other')).toBeUndefined();
  });

  it('filters and sorts 1000 tasks rapidly without degradation', () => {
    const bulk: TodoTask[] = Array.from({ length: 1000 }, (_, i) => {
      const task = createTodoTask(
        {
          title: `Tarea ${i}`,
          description: i % 3 === 0 ? 'Detalle de práctica' : '',
          dueDate: i % 4 === 0 ? TODAY : i % 4 === 1 ? TOMORROW : '',
          priority: i % 3 === 0 ? 'high' : i % 3 === 1 ? 'normal' : 'low',
          subjectId: i % 2 === 0 ? 's1' : '',
        },
        `2026-12-18T${String(i % 24).padStart(2, '0')}:00:00.000Z`,
        `td_${i}`,
      )!;
      return i % 5 === 0 ? toggleTodoTaskStatus(task, '2026-12-18T15:00:00.000Z') : task;
    });

    const t0 = performance.now();
    const counts = deriveTodoCounts(bulk, TODAY);
    const list = filterAndSortTodos(bulk, { view: 'all', todayKey: TODAY });
    const elapsedMs = performance.now() - t0;

    expect(counts.all).toBe(1000);
    expect(list).toHaveLength(1000);
    expect(elapsedMs).toBeLessThan(100);
  });
});
