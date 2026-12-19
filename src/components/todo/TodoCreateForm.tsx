'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { type CreateTodoInput, TODO_PRIORITIES } from '@/domain/todos';
import type { Subject, TodoPriority } from '@/domain/types';

interface TodoCreateFormProps {
  subjects: Subject[];
  defaultDueDate?: string;
  onCreate: (input: CreateTodoInput) => void;
}

/**
 * Isolated task creation form so typing into title/description inputs
 * never triggers re-renders of the task list below.
 */
export const TodoCreateForm = React.memo(function TodoCreateForm({
  subjects,
  defaultDueDate = '',
  onCreate,
}: TodoCreateFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(defaultDueDate);
  const [priority, setPriority] = useState<TodoPriority>('normal');
  const [subjectId, setSubjectId] = useState('');
  const [showDetails, setShowDetails] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title,
      description,
      dueDate,
      priority,
      subjectId,
    });
    setTitle('');
    setDescription('');
    setDueDate(defaultDueDate);
    setPriority('normal');
    setSubjectId('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="oc-panel !p-4 mb-4 space-y-3"
      data-testid="todo-create-form"
    >
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          aria-label="Título de nueva tarea"
          placeholder="AGREGAR NUEVA TAREA..."
          className="oc-input !text-[13px] tracking-wide flex-1"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            aria-expanded={showDetails}
            data-testid="todo-toggle-details-btn"
            className="oc-btn oc-btn-ghost text-[11px] !py-2 !px-3"
          >
            {showDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            DETALLES
          </button>
          <button type="submit" className="oc-btn oc-btn-primary whitespace-nowrap">
            <Plus size={14} />
            CREAR TAREA
          </button>
        </div>
      </div>

      {showDetails && (
        <div className="space-y-3 pt-2 border-t border-[var(--border)]">
          <textarea
            aria-label="Descripción opcional de la tarea"
            placeholder="Descripción o notas de ejecución (opcional)..."
            className="oc-textarea min-h-[72px] !text-[12px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="todo-new-due"
                className="block oc-label mb-1"
              >
                FECHA LÍMITE
              </label>
              <input
                id="todo-new-due"
                type="date"
                className="oc-input !py-1.5 !text-[12px]"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="todo-new-priority"
                className="block oc-label mb-1"
              >
                PRIORIDAD
              </label>
              <select
                id="todo-new-priority"
                className="oc-select !py-1.5 !text-[12px]"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TodoPriority)}
              >
                {TODO_PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="todo-new-subject"
                className="block oc-label mb-1"
              >
                MATERIA (OPCIONAL)
              </label>
              <select
                id="todo-new-subject"
                className="oc-select !py-1.5 !text-[12px]"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">Sin materia</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </form>
  );
});
