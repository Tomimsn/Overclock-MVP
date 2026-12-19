'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Clock,
  Compass,
  ListTodo,
  Pencil,
  Pin,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { DumpCleanupPanel } from '@/components/dump/DumpCleanupPanel';
import { HudHeader, Tag } from '@/components/ui/Primitives';
import {
  DEFAULT_DUMP_RETENTION_DAYS,
  formatRetentionLabel,
  isValidDumpTimestamp,
} from '@/domain/brain-dump';
import type { DumpNote, TodoTask } from '@/domain/types';
import { useOverclockData } from '@/state/OverclockContext';

type DumpFilter = 'all' | 'pinned' | 'explore' | 'completed' | 'trash';

const ACTIVE_FILTERS: { id: Exclude<DumpFilter, 'trash'>; label: string }[] = [
  { id: 'all', label: 'TODAS' },
  { id: 'pinned', label: 'FIJADAS' },
  { id: 'explore', label: 'EXPLORAR DESPUÉS' },
  { id: 'completed', label: 'COMPLETADAS' },
];

function formatNoteTimestamp(ts: number): string {
  if (!isValidDumpTimestamp(ts)) return 'Sin fecha válida';
  const dt = new Date(ts);
  if (Number.isNaN(dt.getTime())) return 'Sin fecha válida';
  return `${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function DumpPage() {
  const {
    hydrated,
    data,
    addDumpNote,
    editDumpNote,
    toggleNotePin,
    toggleNoteExplore,
    toggleNoteComplete,
    deleteDumpNote,
    restoreDumpNote,
    permanentlyDeleteDumpNote,
    emptyDumpTrash,
    runDumpCleanup,
    setDumpRetentionDays,
    convertDumpNoteToTodo,
  } = useOverclockData();

  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<DumpFilter>('all');
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');

  // Execute idempotent cleanup ONCE when Brain Dump opens (zero background intervals)
  const cleanedOnVisitRef = useRef(false);
  useEffect(() => {
    if (!hydrated || cleanedOnVisitRef.current) return;
    cleanedOnVisitRef.current = true;
    runDumpCleanup();
  }, [hydrated, runDumpCleanup]);

  const retentionDays =
    data.settings.dumpRetentionDays === undefined
      ? DEFAULT_DUMP_RETENTION_DAYS
      : data.settings.dumpRetentionDays;

  // Partition active vs trashed notes in a single O(n) pass
  const { activeNotes, trashedNotes, pinnedCount } = useMemo(() => {
    const active: DumpNote[] = [];
    const trashed: DumpNote[] = [];
    let pinned = 0;
    for (const note of data.notes) {
      if (note.deletedAt !== undefined) {
        trashed.push(note);
      } else {
        active.push(note);
        if (note.pinned) pinned += 1;
      }
    }
    return { activeNotes: active, trashedNotes: trashed, pinnedCount: pinned };
  }, [data.notes]);

  // Map Brain Dump note ID -> converted To-Do task for O(1) duplicate prevention & quick link
  const convertedTaskByNoteId = useMemo(() => {
    const map = new Map<string, TodoTask>();
    for (const task of data.todos) {
      if (task.sourceDumpNoteId) {
        map.set(task.sourceDumpNoteId, task);
      }
    }
    return map;
  }, [data.todos]);

  // Memoize filtered, reversed list + formatted timestamps so typing in input never re-scans notes
  const visibleNotes = useMemo(() => {
    const source = filter === 'trash' ? trashedNotes : activeNotes;
    const filtered =
      filter === 'trash'
        ? [...source].sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
        : source
            .filter((n) => {
              if (filter === 'pinned') return n.pinned;
              if (filter === 'explore') return n.explore;
              if (filter === 'completed') return n.completed;
              return true;
            })
            .reverse();

    return filtered.map((note) => ({
      note,
      formattedTime: formatNoteTimestamp(note.timestamp),
      formattedDeletedTime:
        note.deletedAt !== undefined ? formatNoteTimestamp(note.deletedAt) : '',
    }));
  }, [activeNotes, trashedNotes, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    addDumpNote(input);
    setInput('');
    if (filter === 'trash') {
      setFilter('all');
    }
  };

  const handleStartEdit = (note: DumpNote) => {
    setEditingId(note.id);
    setEditText(note.text);
  };

  const handleSaveEdit = (id: string) => {
    if (!editText.trim()) return;
    editDumpNote(id, editText);
    setEditingId(null);
    setEditText('');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditText('');
  };

  return (
    <div className="max-w-[1000px] mx-auto">
      <HudHeader
        title="DESCARGA"
        accent="MENTAL"
        subtitle="CAPTURA PENSAMIENTOS SIN FRICCIÓN"
        right={
          <>
            <Tag variant="amber">{activeNotes.length} NOTAS</Tag>
            <Tag variant="cyan">{pinnedCount} FIJADAS</Tag>
            <button
              type="button"
              data-testid="toggle-dump-cleanup-btn"
              aria-expanded={cleanupOpen}
              onClick={() => setCleanupOpen((o) => !o)}
              className={`oc-btn text-[11px] !py-1.5 !px-3 ${
                cleanupOpen ? 'oc-btn-primary' : 'oc-btn-outline'
              }`}
            >
              <Clock size={12} />
              LIMPIEZA: {formatRetentionLabel(retentionDays)}
            </button>
          </>
        }
      />

      {cleanupOpen && (
        <DumpCleanupPanel
          retentionDays={retentionDays}
          onChangeRetention={setDumpRetentionDays}
          onRunCleanupNow={() => runDumpCleanup({ notify: true })}
        />
      )}

      {/* Single submit handler — preserves BUG-09 fix */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 mb-4">
        <input
          type="text"
          className="oc-input !text-[13px] tracking-wide"
          placeholder="CAPTURA UN PENSAMIENTO..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="oc-btn oc-btn-primary whitespace-nowrap">
          CAPTURAR
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex flex-wrap gap-2">
          {ACTIVE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`oc-btn text-[11px] py-1.5 px-3 ${
                filter === f.id ? 'oc-btn-outline' : 'oc-btn-ghost'
              }`}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            data-testid="dump-filter-trash"
            onClick={() => setFilter('trash')}
            className={`oc-btn text-[11px] py-1.5 px-3 ${
              filter === 'trash' ? 'oc-btn-outline' : 'oc-btn-ghost'
            }`}
          >
            <Trash2 size={12} />
            PAPELERA ({trashedNotes.length})
          </button>
        </div>

        {filter === 'trash' && trashedNotes.length > 0 && (
          <button
            type="button"
            data-testid="empty-dump-trash-btn"
            onClick={emptyDumpTrash}
            className="oc-btn oc-btn-danger text-[11px] !py-1.5 !px-3"
          >
            VACIAR PAPELERA
          </button>
        )}
      </div>

      <div className="space-y-2">
        {visibleNotes.length === 0 ? (
          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--bg3)] p-6 text-center font-mono-oc text-[12px] text-[var(--text3)]">
            {filter === 'trash'
              ? 'La papelera está vacía. Las ideas no fijadas vencidas aparecerán aquí temporalmente antes de purgarse.'
              : `Sin notas en esta vista. ${filter === 'all' ? '¡Captura algo!' : ''}`}
          </div>
        ) : (
          visibleNotes.map(({ note, formattedTime, formattedDeletedTime }) => {
            const isTrash = filter === 'trash';
            const isEditing = editingId === note.id;
            const linkedTask = !isTrash ? convertedTaskByNoteId.get(note.id) : undefined;

            return (
              <div
                key={note.id}
                data-testid={isTrash ? `dump-trash-item-${note.id}` : `dump-note-item-${note.id}`}
                className={`flex items-start gap-3 p-3.5 rounded-[2px] border border-[var(--border)] bg-[var(--bg3)] hover:border-[var(--border2)] transition-all ${
                  !isTrash && note.pinned
                    ? 'border-l-2 border-l-[var(--amber)] bg-gradient-to-r from-[rgba(255,128,0,0.06)] to-transparent'
                    : ''
                }`}
              >
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveEdit(note.id);
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        aria-label="Editar texto de la idea"
                        className="oc-input !text-[13px] !py-1.5"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') handleCancelEdit();
                        }}
                        autoFocus
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="submit" className="oc-btn oc-btn-primary !py-1 !px-2.5 text-[11px]">
                          GUARDAR
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="oc-btn oc-btn-ghost !py-1 !px-2.5 text-[11px]"
                        >
                          CANCELAR
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p
                      className={`text-[14px] leading-relaxed break-words ${
                        note.completed || isTrash
                          ? 'opacity-50 line-through text-[var(--text2)]'
                          : 'text-[var(--text)]'
                      }`}
                    >
                      {note.text}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                      {formattedTime}
                    </span>
                    {note.updatedAt !== undefined && !isTrash && (
                      <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                        · editada
                      </span>
                    )}
                    {isTrash && formattedDeletedTime && (
                      <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                        · en papelera: {formattedDeletedTime}
                      </span>
                    )}
                    {isTrash && note.deletedReason === 'auto-cleanup' && (
                      <Tag variant="amber">LIMPIEZA AUTO</Tag>
                    )}
                    {!isTrash && note.pinned && <Tag variant="amber">FIJADA</Tag>}
                    {!isTrash && note.explore && <Tag variant="purple">EXPLORAR</Tag>}
                    {!isTrash && note.completed && <Tag variant="green">HECHO</Tag>}
                    {linkedTask && (
                      <Link
                        href={`/todo?edit=${encodeURIComponent(linkedTask.id)}`}
                        prefetch={false}
                        data-testid={`dump-linked-todo-${note.id}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-[rgba(34,211,238,0.3)] bg-[var(--cyan-glow)] text-[var(--cyan)] font-hud text-[10px] font-bold tracking-[1px] uppercase hover:brightness-110 transition-all"
                      >
                        <ListTodo size={10} />
                        EN TO-DO
                        <ArrowRight size={10} />
                      </Link>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isTrash ? (
                    <>
                      <button
                        type="button"
                        onClick={() => restoreDumpNote(note.id)}
                        title="Restaurar idea"
                        aria-label="Restaurar nota"
                        className="p-1.5 rounded-[2px] text-[var(--cyan)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
                      >
                        <RotateCcw size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => permanentlyDeleteDumpNote(note.id)}
                        title="Eliminar definitivamente"
                        aria-label="Eliminar nota definitivamente"
                        className="p-1.5 rounded-[2px] text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] cursor-pointer transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => convertDumpNoteToTodo(note.id)}
                        disabled={Boolean(linkedTask)}
                        title={
                          linkedTask
                            ? 'Ya convertida en tarea To-Do'
                            : 'Convertir en tarea To-Do'
                        }
                        aria-label="Convertir idea a tarea To-Do"
                        data-testid={`convert-dump-to-todo-${note.id}`}
                        className={`p-1.5 rounded-[2px] transition-colors ${
                          linkedTask
                            ? 'text-[var(--cyan)] opacity-40 cursor-not-allowed'
                            : 'text-[var(--text3)] hover:text-[var(--cyan)] hover:bg-[var(--surface2)] cursor-pointer'
                        }`}
                      >
                        <ListTodo size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(note)}
                        title="Editar idea"
                        aria-label="Editar nota"
                        className="p-1.5 rounded-[2px] text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleNotePin(note.id)}
                        title="Fijar"
                        aria-label="Fijar nota"
                        className="p-1.5 rounded-[2px] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
                        style={{ color: note.pinned ? 'var(--amber)' : 'var(--text3)' }}
                      >
                        <Pin size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleNoteExplore(note.id)}
                        title="Explorar después"
                        aria-label="Marcar para explorar después"
                        className="p-1.5 rounded-[2px] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
                        style={{ color: note.explore ? 'var(--purple)' : 'var(--text3)' }}
                      >
                        <Compass size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleNoteComplete(note.id)}
                        title="Completar"
                        aria-label="Completar nota"
                        className="p-1.5 rounded-[2px] hover:bg-[var(--surface2)] cursor-pointer transition-colors"
                        style={{ color: note.completed ? 'var(--green)' : 'var(--text3)' }}
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDumpNote(note.id)}
                        title="Mover a papelera"
                        aria-label="Eliminar nota"
                        className="p-1.5 rounded-[2px] text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] cursor-pointer transition-colors"
                      >
                        <X size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
