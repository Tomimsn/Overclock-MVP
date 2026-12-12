'use client';

import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ExamCountdown } from '@/components/exams/ExamCountdown';
import { HudHeader, Panel } from '@/components/ui/Primitives';
import { EXAM_TYPES } from '@/domain/constants';
import {
  calculateGradeAverage,
  getHistoryExams,
  getUpcomingExams,
  resolveExamStatus,
} from '@/domain/exams';
import type { Exam, ExamStatus } from '@/domain/types';
import { useOverclockData } from '@/state/OverclockContext';

type ExamTab = 'upcoming' | 'history' | 'notes';

export default function ExamsPage() {
  const {
    nowMs,
    data,
    resolvedTimezone,
    saveExam,
    deleteExam,
    addExamNote,
    deleteExamNote,
    showToast,
  } = useOverclockData();

  const [activeTab, setActiveTab] = useState<ExamTab>('upcoming');

  // Form state
  const [editId, setEditId] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [typeSel, setTypeSel] = useState<string>('Parcial');
  const [customType, setCustomType] = useState('');
  const [status, setStatus] = useState<ExamStatus>('pending');
  const [grade, setGrade] = useState('');

  // Notes input
  const [noteInput, setNoteInput] = useState('');

  const subjectById = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects],
  );

  const upcoming = useMemo(
    () => getUpcomingExams(data.exams, nowMs, resolvedTimezone),
    [data.exams, nowMs, resolvedTimezone],
  );
  const history = useMemo(
    () => getHistoryExams(data.exams, nowMs, resolvedTimezone),
    [data.exams, nowMs, resolvedTimezone],
  );
  const gradeAvg = useMemo(() => calculateGradeAverage(history), [history]);

  const clearForm = () => {
    setEditId(null);
    setSubjectId('');
    setTitle('');
    setDesc('');
    setDate('');
    setTime('');
    setTypeSel('Parcial');
    setCustomType('');
    setStatus('pending');
    setGrade('');
  };

  const handleEdit = (exam: Exam) => {
    setEditId(exam.id);
    setSubjectId(exam.subjectId || '');
    setTitle(exam.title);
    setDesc(exam.desc || '');
    setDate(exam.date);
    setTime(exam.time || '');
    setStatus(exam.status || 'pending');
    setGrade(exam.grade !== null && exam.grade !== undefined ? String(exam.grade) : '');

    const isPreset = (EXAM_TYPES as readonly string[]).includes(exam.type);
    if (isPreset) {
      setTypeSel(exam.type);
      setCustomType('');
    } else {
      setTypeSel('Otro');
      setCustomType(exam.type);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('⚠ INGRESA UN TÍTULO');
      return;
    }
    if (!date) {
      showToast('⚠ INGRESA UNA FECHA');
      return;
    }

    const finalType = typeSel === 'Otro' && customType.trim() ? customType.trim() : typeSel;
    saveExam({
      id: editId ?? undefined,
      title: title.trim(),
      subjectId,
      desc: desc.trim(),
      date,
      time,
      type: finalType,
      status,
      grade: grade.trim() === '' ? null : grade.trim(),
    });
    clearForm();
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addExamNote(noteInput);
    setNoteInput('');
  };

  const subjectMeta = (id: string) => {
    const s = id ? subjectById.get(id) : undefined;
    if (s) return { name: s.name, color: s.color };
    if (id) return { name: 'Materia eliminada', color: '#475569' };
    return { name: '—', color: 'var(--accent)' };
  };

  return (
    <div className="max-w-[1320px] mx-auto">
      <HudHeader
        title="EXÁMENES"
        accent="/ EVALUACIONES"
        subtitle={`GESTIÓN DE EVALUACIONES Y RESULTADOS · ZONA: ${resolvedTimezone}`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 items-start">
        {/* Left column: tabs + lists */}
        <div className="min-w-0">
          <div className="flex border-b border-[var(--border)] mb-4 overflow-x-auto">
            {(
              [
                { id: 'upcoming', label: `PRÓXIMOS (${upcoming.length})` },
                { id: 'history', label: `HISTORIAL (${history.length})` },
                { id: 'notes', label: `NOTAS (${data.examNotes.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 sm:px-3.5 py-2 font-hud text-[11px] font-bold tracking-[1.5px] uppercase border-b-2 -mb-px cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'text-[var(--accent)] border-[var(--accent)]'
                    : 'text-[var(--text3)] border-transparent hover:text-[var(--text2)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'upcoming' && (
            <div className="space-y-2">
              {upcoming.length === 0 ? (
                <div className="oc-panel text-center py-10 font-mono-oc text-[11px] text-[var(--text3)]">
                  SIN EXÁMENES PRÓXIMOS
                  <br />
                  <span className="opacity-60">Crea uno con el formulario →</span>
                </div>
              ) : (
                upcoming.map((exam) => {
                  const meta = subjectMeta(exam.subjectId);
                  const resolved = resolveExamStatus(exam, nowMs, resolvedTimezone);
                  return (
                    <div
                      key={exam.id}
                      className={`rounded-[4px] border border-[var(--border)] bg-[var(--bg2)] p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start hover:border-[var(--border2)] transition-colors ${
                        resolved === 'today-state' ? 'bg-[var(--amber-glow)]' : ''
                      }`}
                      style={{ borderLeft: `2px solid ${meta.color}` }}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span
                            className="inline-flex px-1.5 py-0.5 rounded-[2px] border font-hud text-[9px] font-extrabold tracking-[1.5px] uppercase"
                            style={{ color: meta.color, borderColor: `${meta.color}55` }}
                          >
                            {exam.type}
                          </span>
                          <span className="font-hud text-[15px] font-extrabold text-[var(--text)]">
                            {exam.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 font-mono-oc text-[10px] text-[var(--text3)]">
                          <span>
                            {exam.date}
                            {exam.time ? ` · ${exam.time}` : ''}
                          </span>
                          <span style={{ color: meta.color }}>{meta.name}</span>
                        </div>
                        {exam.desc && (
                          <p className="font-mono-oc text-[11px] text-[var(--text3)] mt-1.5 break-words">
                            {exam.desc}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <ExamCountdown exam={exam} timezone={resolvedTimezone} />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEdit(exam)}
                            className="oc-btn oc-btn-ghost text-[10px] py-1 px-2"
                          >
                            EDITAR
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteExam(exam.id)}
                            aria-label={`Eliminar ${exam.title}`}
                            className="oc-btn oc-btn-danger text-[10px] py-1 px-2"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div>
              <div className="flex items-center gap-3 bg-[var(--bg3)] border border-[var(--border)] rounded-[2px] px-4 py-3 mb-3">
                {gradeAvg.average !== null ? (
                  <>
                    <div className="font-hud text-[30px] font-black text-[var(--accent)] leading-none">
                      {gradeAvg.average.toFixed(1)}
                    </div>
                    <div>
                      <div className="font-mono-oc text-[10px] text-[var(--text3)] tracking-[2px]">
                        PROMEDIO DE NOTAS
                      </div>
                      <div className="font-mono-oc text-[10px] text-[var(--text2)]">
                        {gradeAvg.gradedCount}{' '}
                        {gradeAvg.gradedCount === 1 ? 'examen calificado' : 'exámenes calificados'}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="font-mono-oc text-[11px] text-[var(--text3)]">
                    Sin notas registradas aún
                  </div>
                )}
              </div>

              {history.length === 0 ? (
                <div className="oc-panel text-center py-10 font-mono-oc text-[11px] text-[var(--text3)]">
                  SIN HISTORIAL AÚN
                </div>
              ) : (
                <div className="space-y-2">
                  {history.map((exam) => {
                    const meta = subjectMeta(exam.subjectId);
                    const badgeLabel =
                      exam.status === 'approved'
                        ? 'APROBADO'
                        : exam.status === 'failed'
                          ? 'REPROBADO'
                          : 'PENDIENTE';
                    const badgeTone =
                      exam.status === 'approved'
                        ? 'text-[var(--green)] bg-[var(--green-glow)] border-[rgba(0,210,190,0.3)]'
                        : exam.status === 'failed'
                          ? 'text-[var(--red)] bg-[var(--red-glow)] border-[rgba(239,26,45,0.3)]'
                          : 'text-[var(--accent)] bg-[var(--accent-glow)] border-[var(--accent)]';

                    const gradeNum =
                      exam.grade !== null && exam.grade !== ''
                        ? Number.parseFloat(String(exam.grade))
                        : Number.NaN;
                    const gradeText = Number.isFinite(gradeNum) ? gradeNum.toFixed(1) : '—';

                    return (
                      <div
                        key={exam.id}
                        className="rounded-[4px] border border-[var(--border)] bg-[var(--bg2)] p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start"
                        style={{ borderLeft: `2px solid ${meta.color}` }}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span
                              className="inline-flex px-1.5 py-0.5 rounded-[2px] border font-hud text-[9px] font-extrabold tracking-[1.5px] uppercase"
                              style={{ color: meta.color, borderColor: `${meta.color}55` }}
                            >
                              {exam.type}
                            </span>
                            <span className="font-hud text-[15px] font-extrabold text-[var(--text)]">
                              {exam.title}
                            </span>
                            <span
                              className={`inline-flex px-1.5 py-0.5 rounded-[2px] border font-hud text-[9px] font-extrabold tracking-[1.5px] uppercase ${badgeTone}`}
                            >
                              {badgeLabel}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono-oc text-[10px] text-[var(--text3)]">
                            <span>{exam.date}</span>
                            <span style={{ color: meta.color }}>{meta.name}</span>
                          </div>
                          {exam.desc && (
                            <p className="font-mono-oc text-[11px] text-[var(--text3)] mt-1">
                              {exam.desc}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <div
                            className={`font-hud text-[22px] font-black leading-none ${
                              exam.status === 'approved'
                                ? 'text-[var(--green)]'
                                : exam.status === 'failed'
                                  ? 'text-[var(--red)]'
                                  : 'text-[var(--text2)]'
                            }`}
                          >
                            {gradeText}
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEdit(exam)}
                              className="oc-btn oc-btn-ghost text-[10px] py-1 px-2"
                            >
                              EDITAR
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteExam(exam.id)}
                              className="oc-btn oc-btn-danger text-[10px] py-1 px-2"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'notes' && (
            <div>
              <form onSubmit={handleSaveNote} className="mb-4">
                <textarea
                  className="oc-textarea min-h-[140px]"
                  placeholder="Notas, estrategias, apuntes generales sobre tus exámenes..."
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                />
                <button type="submit" className="oc-btn oc-btn-outline mt-2 text-[11px]">
                  GUARDAR NOTA
                </button>
              </form>

              <div className="space-y-2">
                {data.examNotes.length === 0 ? (
                  <div className="oc-panel text-center py-8 font-mono-oc text-[11px] text-[var(--text3)]">
                    SIN NOTAS AÚN
                  </div>
                ) : (
                  [...data.examNotes].reverse().map((note) => (
                    <div
                      key={note.id}
                      className="flex items-start gap-3 p-3.5 rounded-[2px] border border-[var(--border)] bg-[var(--bg3)]"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] text-[var(--text)] whitespace-pre-wrap break-words">
                          {note.text}
                        </p>
                        <div className="font-mono-oc text-[10px] text-[var(--text3)] mt-1.5">
                          {new Date(note.createdAt).toLocaleString('es-AR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteExamNote(note.id)}
                        aria-label="Eliminar nota de examen"
                        className="p-1.5 text-[var(--text3)] hover:text-[var(--red)] cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right column: Sticky Create/Edit Form */}
        <Panel title={editId ? 'EDITAR EXAMEN' : 'CREAR EXAMEN'} className="lg:sticky lg:top-5">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="exam-subject" className="oc-label block mb-1">
                MATERIA
              </label>
              <select
                id="exam-subject"
                className="oc-select"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">— Seleccionar materia —</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="exam-title" className="oc-label block mb-1">
                TÍTULO DEL EXAMEN
              </label>
              <input
                id="exam-title"
                type="text"
                className="oc-input"
                placeholder="Ej: Parcial 1, Final Álgebra..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="exam-desc" className="oc-label block mb-1">
                DESCRIPCIÓN CORTA
              </label>
              <input
                id="exam-desc"
                type="text"
                className="oc-input"
                placeholder="Temas, unidades, info adicional..."
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="exam-date" className="oc-label block mb-1">
                  FECHA
                </label>
                <input
                  id="exam-date"
                  type="date"
                  className="oc-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="exam-time" className="oc-label block mb-1">
                  HORA
                </label>
                <input
                  id="exam-time"
                  type="time"
                  className="oc-input"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="exam-type" className="oc-label block mb-1">
                TIPO DE EXAMEN
              </label>
              <select
                id="exam-type"
                className="oc-select"
                value={typeSel}
                onChange={(e) => setTypeSel(e.target.value)}
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t === 'Otro' ? 'Otro (personalizado)' : t}
                  </option>
                ))}
              </select>
              {typeSel === 'Otro' && (
                <input
                  type="text"
                  className="oc-input mt-2"
                  placeholder="Nombre del tipo personalizado..."
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value)}
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="exam-status" className="oc-label block mb-1">
                  ESTADO
                </label>
                <select
                  id="exam-status"
                  className="oc-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ExamStatus)}
                >
                  <option value="pending">Pendiente</option>
                  <option value="approved">Aprobado</option>
                  <option value="failed">Reprobado</option>
                </select>
              </div>
              <div>
                <label htmlFor="exam-grade" className="oc-label block mb-1">
                  NOTA OBTENIDA
                </label>
                <input
                  id="exam-grade"
                  type="number"
                  min={0}
                  max={10}
                  step={0.1}
                  className="oc-input"
                  placeholder="Ej: 8.5"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button type="submit" className="oc-btn oc-btn-primary flex-1">
                {editId ? '✓ GUARDAR CAMBIOS' : '+ CREAR EXAMEN'}
              </button>
              {editId && (
                <button
                  type="button"
                  onClick={clearForm}
                  aria-label="Cancelar edición"
                  className="oc-btn oc-btn-ghost px-3"
                >
                  ✕
                </button>
              )}
            </div>
          </form>
        </Panel>
      </div>
    </div>
  );
}
