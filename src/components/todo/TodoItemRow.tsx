'use client';

import React, { useState } from 'react';
import { Calendar, Check, Pencil, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { Tag } from '@/components/ui/Primitives';
import { isTodoOverdue, TODO_PRIORITIES, type UpdateTodoInput } from '@/domain/todos';
import type { Subject, TodoPriority, TodoTask } from '@/domain/types';

interface TodoItemRowProps {
  task: TodoTask;
  subject?: Subject;
  subjects: Subject[];
  todayKey: string;
  isEditing: boolean;
  onStartEdit: (id: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: (id: string, patch: UpdateTodoInput) => void;
  onToggleComplete: (id: string) => void;
  onDelete: (id: string) => void;
}

const PRIORITY_VARIANT: Record<TodoPriority, 'red' | 'cyan' | 'default'> = {
  high: 'red',
  normal: 'cyan',
  low: 'default',
};

const PRIORITY_LABEL: Record<TodoPriority, string> = {
  high: 'ALTA',
  normal: 'NORMAL',
  low: 'BAJA',
};

function TodoInlineEditor({
  task,
  subjects,
  onCancelEdit,
  onSaveEdit,
}: {
  task: TodoTask;
  subjects: Subject[];
  onCancelEdit: () => void;
  onSaveEdit: (id: string, patch: UpdateTodoInput) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [dueDate, setDueDate] = useState(task.dueDate);
  const [priority, setPriority] = useState<TodoPriority>(task.priority);
  const [subjectId, setSubjectId] = useState(task.subjectId);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSaveEdit(task.id, {
      title,
      description,
      dueDate,
      priority,
      subjectId,
    });
  };

  return (
    <form
      onSubmit={handleSave}
      data-testid={`todo-edit-form-${task.id}`}
      className="rounded-[8px] border border-[var(--accent)] bg-[var(--bg2)] p-4 space-y-3"
    >
      <input
        type="text"
        aria-label="Editar título de tarea"
        className="oc-input !text-[13px]"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
        autoFocus
      />
      <textarea
        aria-label="Editar descripción de tarea"
        placeholder="Descripción (opcional)..."
        className="oc-textarea min-h-[68px] !text-[12px]"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        maxLength={2000}
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block oc-label mb-1">FECHA LÍMITE</label>
          <input
            type="date"
            aria-label="Editar fecha límite"
            className="oc-input !py-1.5 !text-[12px]"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>
        <div>
          <label className="block oc-label mb-1">PRIORIDAD</label>
          <select
            aria-label="Editar prioridad"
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
          <label className="block oc-label mb-1">MATERIA</label>
          <select
            aria-label="Editar materia asociada"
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
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancelEdit}
          className="oc-btn oc-btn-ghost !py-1.5 !px-3 text-[11px]"
        >
          CANCELAR
        </button>
        <button type="submit" className="oc-btn oc-btn-primary !py-1.5 !px-3.5 text-[11px]">
          GUARDAR CAMBIOS
        </button>
      </div>
    </form>
  );
}

export const TodoItemRow = React.memo(function TodoItemRow({
  task,
  subject,
  subjects,
  todayKey,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleComplete,
  onDelete,
}: TodoItemRowProps) {
  if (isEditing) {
    return (
      <TodoInlineEditor
        task={task}
        subjects={subjects}
        onCancelEdit={onCancelEdit}
        onSaveEdit={onSaveEdit}
      />
    );
  }

  const isCompleted = task.status === 'completed';
  const overdue = isTodoOverdue(task, todayKey);
  const isToday = !isCompleted && task.dueDate === todayKey;

  return (
    <div
      data-testid={`todo-item-${task.id}`}
      className={`flex items-start gap-3 p-3.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] hover:border-[var(--border2)] transition-colors ${
        !isCompleted && task.priority === 'high'
          ? 'border-l-2 border-l-[var(--red)]'
          : !isCompleted && isToday
            ? 'border-l-2 border-l-[var(--accent)]'
            : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onToggleComplete(task.id)}
        aria-label={isCompleted ? `Reabrir tarea ${task.title}` : `Completar tarea ${task.title}`}
        title={isCompleted ? 'Reabrir tarea' : 'Marcar como completada'}
        data-testid={`todo-toggle-${task.id}`}
        className={`mt-0.5 w-5 h-5 rounded-[5px] border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
          isCompleted
            ? 'bg-[var(--green)] border-[var(--green)] text-[#04110b]'
            : 'border-[var(--border2)] hover:border-[var(--accent)] text-transparent'
        }`}
      >
        <Check size={13} strokeWidth={2.6} />
      </button>

      <div className="flex-1 min-w-0">
        <p
          className={`text-[14px] font-medium leading-snug break-words ${
            isCompleted ? 'line-through opacity-50 text-[var(--text2)]' : 'text-[var(--text)]'
          }`}
        >
          {task.title}
        </p>

        {task.description && (
          <p
            className={`mt-1 text-[12px] leading-relaxed whitespace-pre-line break-words ${
              isCompleted ? 'opacity-40 text-[var(--text3)]' : 'text-[var(--text2)]'
            }`}
          >
            {task.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <Tag variant={PRIORITY_VARIANT[task.priority]}>{PRIORITY_LABEL[task.priority]}</Tag>

          {task.dueDate && (
            <Tag variant={overdue ? 'red' : isToday ? 'cyan' : 'default'}>
              <Calendar size={10} />
              {overdue ? `VENCIDA · ${task.dueDate}` : isToday ? `HOY · ${task.dueDate}` : task.dueDate}
            </Tag>
          )}

          {subject && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-[var(--border2)] bg-[var(--bg2)] font-mono-oc text-[10px] text-[var(--text2)]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: subject.color }}
              />
              {subject.name}
            </span>
          )}

          {task.sourceDumpNoteId && (
            <Tag variant="purple">
              <Sparkles size={10} />
              DESDE BRAIN DUMP
            </Tag>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isCompleted ? (
          <button
            type="button"
            onClick={() => onToggleComplete(task.id)}
            title="Reabrir tarea"
            aria-label={`Reabrir ${task.title}`}
            className="p-1.5 rounded-[4px] text-[var(--cyan)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
          >
            <RotateCcw size={14} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onStartEdit(task.id)}
            title="Editar tarea"
            aria-label={`Editar tarea ${task.title}`}
            data-testid={`todo-edit-btn-${task.id}`}
            className="p-1.5 rounded-[4px] text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
          >
            <Pencil size={14} />
          </button>
        )}

        <button
          type="button"
          onClick={() => onDelete(task.id)}
          title="Eliminar tarea"
          aria-label={`Eliminar tarea ${task.title}`}
          data-testid={`todo-delete-btn-${task.id}`}
          className="p-1.5 rounded-[4px] text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] cursor-pointer transition-colors"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
});
