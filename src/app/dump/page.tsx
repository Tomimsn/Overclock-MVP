'use client';

import React, { useMemo, useState } from 'react';
import { Check, Compass, Pin, X } from 'lucide-react';
import { HudHeader, Tag } from '@/components/ui/Primitives';
import { useOverclockData } from '@/state/OverclockContext';

type DumpFilter = 'all' | 'pinned' | 'explore' | 'completed';

const FILTERS: { id: DumpFilter; label: string }[] = [
  { id: 'all', label: 'TODAS' },
  { id: 'pinned', label: 'FIJADAS' },
  { id: 'explore', label: 'EXPLORAR DESPUÉS' },
  { id: 'completed', label: 'COMPLETADAS' },
];

export default function DumpPage() {
  const {
    data,
    addDumpNote,
    toggleNotePin,
    toggleNoteExplore,
    toggleNoteComplete,
    deleteDumpNote,
  } = useOverclockData();

  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<DumpFilter>('all');

  const pinnedCount = useMemo(
    () => data.notes.reduce((acc, n) => acc + (n.pinned ? 1 : 0), 0),
    [data.notes],
  );

  // Memoize filtered, reversed list + formatted timestamps so typing in input never re-scans notes
  const visibleNotes = useMemo(() => {
    const filtered = data.notes.filter((n) => {
      if (filter === 'pinned') return n.pinned;
      if (filter === 'explore') return n.explore;
      if (filter === 'completed') return n.completed;
      return true;
    });
    return filtered.reverse().map((note) => {
      const dt = new Date(note.timestamp);
      const formattedTime = Number.isNaN(dt.getTime())
        ? ''
        : `${dt.toLocaleDateString()} ${dt.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`;
      return { note, formattedTime };
    });
  }, [data.notes, filter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    addDumpNote(input);
    setInput('');
  };

  return (
    <div className="max-w-[1000px] mx-auto">
      <HudHeader
        title="DESCARGA"
        accent="MENTAL"
        subtitle="CAPTURA PENSAMIENTOS SIN FRICCIÓN"
        right={
          <>
            <Tag variant="amber">{data.notes.length} NOTAS</Tag>
            <Tag variant="cyan">{pinnedCount} FIJADAS</Tag>
          </>
        }
      />

      {/* Single submit handler — fixes BUG-09 duplicate Enter listener */}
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

      <div className="flex flex-wrap gap-2 mb-4">
        {FILTERS.map((f) => (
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
      </div>

      <div className="space-y-2">
        {visibleNotes.length === 0 ? (
          <div className="rounded-[2px] border border-[var(--border)] bg-[var(--bg3)] p-6 text-center font-mono-oc text-[12px] text-[var(--text3)]">
            Sin notas en esta vista. {filter === 'all' ? '¡Captura algo!' : ''}
          </div>
        ) : (
          visibleNotes.map(({ note, formattedTime }) => {
            return (
              <div
                key={note.id}
                className={`flex items-start gap-3 p-3.5 rounded-[2px] border border-[var(--border)] bg-[var(--bg3)] hover:border-[var(--border2)] transition-all ${
                  note.pinned
                    ? 'border-l-2 border-l-[var(--amber)] bg-gradient-to-r from-[rgba(255,128,0,0.06)] to-transparent'
                    : ''
                }`}
              >
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-[14px] leading-relaxed break-words ${
                      note.completed
                        ? 'opacity-40 line-through text-[var(--text2)]'
                        : 'text-[var(--text)]'
                    }`}
                  >
                    {note.text}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="font-mono-oc text-[10px] text-[var(--text3)]">
                      {formattedTime}
                    </span>
                    {note.pinned && <Tag variant="amber">FIJADA</Tag>}
                    {note.explore && <Tag variant="purple">EXPLORAR</Tag>}
                    {note.completed && <Tag variant="green">HECHO</Tag>}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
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
                    title="Eliminar"
                    aria-label="Eliminar nota"
                    className="p-1.5 rounded-[2px] text-[var(--text3)] hover:text-[var(--red)] hover:bg-[var(--red-glow)] cursor-pointer transition-colors"
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
