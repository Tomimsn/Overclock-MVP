'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PenLine, Search } from 'lucide-react';
import { TodoCreateForm } from '@/components/todo/TodoCreateForm';
import { TodoItemRow } from '@/components/todo/TodoItemRow';
import { HudHeader, Tag } from '@/components/ui/Primitives';
import {
  deriveTodoCounts,
  filterAndSortTodos,
  TODO_PRIORITIES,
  TODO_VIEWS,
  type UpdateTodoInput,
} from '@/domain/todos';
import type { Subject, TodoPriority, TodoViewFilter } from '@/domain/types';
import { useOverclockData } from '@/state/OverclockContext';

export default function TodoPage() {
  const {
    hydrated,
    todayKey,
    data,
    addTodo,
    updateTodo,
    toggleTodoComplete,
    deleteTodo,
  } = useOverclockData();

  const [view, setView] = useState<TodoViewFilter>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<TodoPriority | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Support deep-link `?edit=<taskId>` from Brain Dump's "EN TO-DO" badge cleanly without Suspense overhead
  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetId = params.get('edit');
    if (targetId && data.todos.some((t) => t.id === targetId)) {
      queueMicrotask(() => setEditingId(targetId));
    }
  }, [hydrated, data.todos]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    for (const s of data.subjects) {
      map.set(s.id, s);
    }
    return map;
  }, [data.subjects]);

  const counts = useMemo(
    () => deriveTodoCounts(data.todos, todayKey),
    [data.todos, todayKey],
  );

  const visibleTodos = useMemo(
    () =>
      filterAndSortTodos(data.todos, {
        view,
        todayKey,
        subjectId: subjectFilter,
        priority: priorityFilter,
        query: searchQuery,
      }),
    [data.todos, view, todayKey, subjectFilter, priorityFilter, searchQuery],
  );

  const handleSaveEdit = useCallback(
    (id: string, patch: UpdateTodoInput) => {
      updateTodo(id, patch);
      setEditingId(null);
    },
    [updateTodo],
  );

  const handleCancelEdit = useCallback(() => {
    setEditingId(null);
  }, []);

  const handleStartEdit = useCallback((id: string) => {
    setEditingId(id);
  }, []);

  const countForView = (v: TodoViewFilter): number => {
    if (v === 'all') return counts.all;
    if (v === 'today') return counts.today;
    if (v === 'upcoming') return counts.upcoming;
    return counts.completed;
  };

  return (
    <div className="max-w-[1000px] mx-auto">
      <HudHeader
        title="TAREAS"
        accent="TO-DO"
        subtitle="GESTIÓN DE ACCIONES CON PRIORIDAD, VENCIMIENTO Y MATERIA"
        right={
          <>
            <Tag variant="cyan">{counts.pending} PENDIENTES</Tag>
            {counts.overdue > 0 && <Tag variant="red">{counts.overdue} VENCIDAS</Tag>}
            <Tag variant="green">{counts.completed} COMPLETADAS</Tag>
            <Link
              href="/dump"
              prefetch={false}
              className="oc-btn oc-btn-ghost text-[11px] !py-1.5 !px-3"
            >
              <PenLine size={12} />
              BRAIN DUMP
            </Link>
          </>
        }
      />

      <TodoCreateForm subjects={data.subjects} onCreate={addTodo} />

      {/* View Switcher + Compact Secondary Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 mb-4">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Vistas de tareas">
          {TODO_VIEWS.map((v) => {
            const active = view === v.id;
            return (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`todo-view-${v.id}`}
                onClick={() => setView(v.id)}
                className={`oc-btn text-[11px] py-1.5 px-3 ${
                  active ? 'oc-btn-outline' : 'oc-btn-ghost'
                }`}
              >
                {v.label} ({countForView(v.id)})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text3)] pointer-events-none"
            />
            <input
              type="text"
              aria-label="Buscar tareas"
              placeholder="Buscar..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="oc-input !pl-8 !py-1.5 !text-[12px] !w-full sm:!w-[160px]"
            />
          </div>

          <select
            aria-label="Filtrar por prioridad"
            className="oc-select !py-1.5 !text-[11px] !w-auto"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TodoPriority | 'all')}
          >
            <option value="all">Prioridad: Todas</option>
            {TODO_PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por materia"
            className="oc-select !py-1.5 !text-[11px] !w-auto max-w-[180px]"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
          >
            <option value="all">Materia: Todas</option>
            <option value="none">Sin materia</option>
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-2" data-testid="todo-list">
        {visibleTodos.length === 0 ? (
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] p-7 text-center font-mono-oc text-[12px] text-[var(--text3)]">
            {view === 'all' && data.todos.length === 0
              ? 'Todavía no tienes tareas. Crea una arriba o convierte una idea desde Brain Dump.'
              : 'No hay tareas que coincidan con esta vista o filtro.'}
          </div>
        ) : (
          visibleTodos.map((task) => (
            <TodoItemRow
              key={task.id}
              task={task}
              subject={task.subjectId ? subjectMap.get(task.subjectId) : undefined}
              subjects={data.subjects}
              todayKey={todayKey}
              isEditing={editingId === task.id}
              onStartEdit={handleStartEdit}
              onCancelEdit={handleCancelEdit}
              onSaveEdit={handleSaveEdit}
              onToggleComplete={toggleTodoComplete}
              onDelete={deleteTodo}
            />
          ))
        )}
      </div>
    </div>
  );
}
