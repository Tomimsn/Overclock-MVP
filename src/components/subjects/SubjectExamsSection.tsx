'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ExamCountdown } from '@/components/exams/ExamCountdown';
import { Modal, Panel, Tag } from '@/components/ui/Primitives';
import { EXAM_TYPES } from '@/domain/constants';
import {
  calculateGradeAverage,
  formatExamStatusLabel,
  getExamsForSubject,
  getExamTypeCategory,
  getHistoryExams,
  getUpcomingExams,
  resolveExamStatus,
} from '@/domain/exams';
import type { Exam, ExamStatus, Subject } from '@/domain/types';
import { useOverclockClock, useOverclockData } from '@/state/OverclockContext';

function typeBadgeClasses(type: string): string {
  const cat = getExamTypeCategory(type);
  if (cat === 'final') {
    return 'text-[var(--red)] bg-[var(--red-glow)] border-[rgba(239,26,45,0.45)]';
  }
  if (cat === 'midterm') {
    return 'text-[var(--amber)] bg-[var(--amber-glow)] border-[rgba(255,128,0,0.45)]';
  }
  if (cat === 'retake') {
    return 'text-[var(--purple)] bg-[rgba(176,82,255,0.12)] border-[rgba(176,82,255,0.45)]';
  }
  return 'text-[var(--accent)] bg-[var(--accent-glow)] border-[var(--accent)]';
}

function statusBadgeVariant(status: ExamStatus | ReturnType<typeof resolveExamStatus>) {
  if (status === 'approved' || status === 'completed') return 'green' as const;
  if (status === 'prepared') return 'cyan' as const;
  if (status === 'failed') return 'red' as const;
  if (status === 'today-state' || status === 'past-pending') return 'amber' as const;
  return 'default' as const;
}

/**
 * Subject-scoped Assessment Manager.
 * Every exam created, edited, viewed, or deleted here belongs strictly to `subject.id`.
 */
export function SubjectExamsSection({
  subject,
  onClose,
}: {
  subject: Subject;
  onClose: () => void;
}) {
  const { data, resolvedTimezone, saveExam, deleteExam, showToast } = useOverclockData();
  const nowMs = useOverclockClock();

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [typeSel, setTypeSel] = useState<string>('Parcial');
  const [customType, setCustomType] = useState('');
  const [status, setStatus] = useState<ExamStatus>('pending');
  const [grade, setGrade] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Exam | null>(null);

  const subjectExams = useMemo(
    () => getExamsForSubject(data.exams, subject.id),
    [data.exams, subject.id],
  );
  const upcoming = useMemo(
    () => getUpcomingExams(subjectExams, nowMs, resolvedTimezone),
    [subjectExams, nowMs, resolvedTimezone],
  );
  const history = useMemo(
    () => getHistoryExams(subjectExams, nowMs, resolvedTimezone),
    [subjectExams, nowMs, resolvedTimezone],
  );
  const gradeAvg = useMemo(() => calculateGradeAverage(subjectExams), [subjectExams]);

  const openCreate = () => {
    setEditId(null);
    setTitle('');
    setDesc('');
    setDate('');
    setTime('');
    setTypeSel('Parcial');
    setCustomType('');
    setStatus('pending');
    setGrade('');
    setFormOpen(true);
  };

  const openEdit = (exam: Exam) => {
    setEditId(exam.id);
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
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('⚠ Ingresa un nombre para la evaluación.');
      return;
    }
    if (!date) {
      showToast('⚠ Ingresa la fecha de la evaluación.');
      return;
    }

    const finalType = typeSel === 'Otro' && customType.trim() ? customType.trim() : typeSel;
    const saved = saveExam({
      id: editId ?? undefined,
      subjectId: subject.id,
      title: title.trim(),
      desc: desc.trim(),
      date,
      time,
      type: finalType,
      status,
      grade: grade.trim() === '' ? null : grade.trim(),
    });
    if (saved) {
      setFormOpen(false);
    }
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteExam(pendingDelete.id);
    setPendingDelete(null);
  };

  return (
    <Panel
      className="mt-5"
      title={`EVALUACIONES DE ${subject.name.toUpperCase()}`}
      action={
        <div className="flex flex-wrap items-center gap-2">
          {gradeAvg.average !== null && (
            <Tag variant="cyan">PROM: {gradeAvg.average.toFixed(1)}</Tag>
          )}
          <button
            type="button"
            onClick={openCreate}
            data-testid="add-subject-exam-btn"
            className="oc-btn oc-btn-primary !py-1 !px-3 !min-h-[30px] !text-[10px]"
          >
            <Plus size={12} />
            NUEVO EXAMEN
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de evaluaciones"
            className="p-1.5 rounded-[6px] text-[var(--text3)] hover:text-[var(--text)] hover:bg-[var(--surface2)] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      }
    >
      <div data-testid="subject-exams-panel" data-subject-id={subject.id} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <span
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[16px] bg-[var(--bg3)] border border-[var(--border)]"
              style={{ color: subject.color }}
            >
              {subject.icon || '📚'}
            </span>
            <div>
              <div className="font-hud text-[15px] font-bold" style={{ color: subject.color }}>
                {subject.name}
              </div>
              <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                {upcoming.length} próximos · {history.length} completados / historial · Zona:{' '}
                {resolvedTimezone}
              </div>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {subjectExams.length === 0 ? (
          <div className="rounded-[10px] border border-dashed border-[var(--border2)] bg-[var(--bg3)] py-8 px-4 text-center">
            <Calendar size={22} className="mx-auto text-[var(--text3)] mb-2 opacity-70" />
            <p className="font-mono-oc text-[12px] text-[var(--text2)]">
              Esta materia todavía no tiene exámenes cargados.
            </p>
            <p className="font-mono-oc text-[10px] text-[var(--text3)] mt-1">
              Puedes agregar parciales, finales, recuperatorios o trabajos prácticos desde aquí.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="oc-btn oc-btn-outline mt-4 !text-[11px]"
            >
              <Plus size={12} />
              AGREGAR PRIMER EXAMEN
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Upcoming Exams */}
            {upcoming.length > 0 && (
              <div>
                <div className="oc-label mb-2 flex items-center gap-1.5">
                  <Clock size={11} className="text-[var(--accent)]" />
                  PRÓXIMAS EVALUACIONES ({upcoming.length})
                </div>
                <div className="space-y-2">
                  {upcoming.map((exam) => {
                    const resolved = resolveExamStatus(exam, nowMs, resolvedTimezone);
                    return (
                      <div
                        key={exam.id}
                        data-testid={`subject-exam-item-${exam.id}`}
                        className={`rounded-[10px] border border-[var(--border)] bg-[var(--bg3)] p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start ${
                          resolved === 'today-state' ? 'bg-[var(--amber-glow)]' : ''
                        }`}
                        style={{ borderLeft: `3px solid ${subject.color}` }}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full border font-hud text-[9px] font-extrabold tracking-[1.5px] uppercase ${typeBadgeClasses(exam.type)}`}
                            >
                              {exam.type}
                            </span>
                            <span className="font-hud text-[16px] font-extrabold text-[var(--text)]">
                              {exam.title}
                            </span>
                            <Tag variant={statusBadgeVariant(resolved)}>
                              {formatExamStatusLabel(resolved)}
                            </Tag>
                          </div>
                          <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                            {exam.date}
                            {exam.time ? ` · ${exam.time}` : ''}
                          </div>
                          {exam.desc && (
                            <p className="font-mono-oc text-[11px] text-[var(--text2)] mt-1.5 break-words">
                              Temas: {exam.desc}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col sm:items-end gap-2">
                          <ExamCountdown exam={exam} timezone={resolvedTimezone} />
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(exam)}
                              aria-label={`Editar examen ${exam.title}`}
                              className="oc-btn oc-btn-ghost !py-1 !px-2.5 !min-h-[28px] !text-[10px]"
                            >
                              <Pencil size={11} />
                              EDITAR
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(exam)}
                              aria-label={`Eliminar examen ${exam.title}`}
                              className="oc-btn oc-btn-danger !py-1 !px-2.5 !min-h-[28px] !text-[10px]"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Completed / History Exams */}
            {history.length > 0 && (
              <div>
                <div className="oc-label mb-2 flex items-center gap-1.5">
                  <CheckCircle2 size={11} className="text-[var(--green)]" />
                  COMPLETADOS E HISTORIAL ({history.length})
                </div>
                <div className="space-y-2">
                  {history.map((exam) => {
                    const resolved = resolveExamStatus(exam, nowMs, resolvedTimezone);
                    const gradeNum =
                      exam.grade !== null && exam.grade !== ''
                        ? Number.parseFloat(String(exam.grade))
                        : Number.NaN;
                    const gradeText = Number.isFinite(gradeNum) ? gradeNum.toFixed(1) : '—';

                    return (
                      <div
                        key={exam.id}
                        data-testid={`subject-exam-item-${exam.id}`}
                        className="rounded-[10px] border border-[var(--border)] bg-[var(--bg3)] p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start"
                        style={{ borderLeft: `3px solid ${subject.color}` }}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full border font-hud text-[9px] font-extrabold tracking-[1.5px] uppercase ${typeBadgeClasses(exam.type)}`}
                            >
                              {exam.type}
                            </span>
                            <span className="font-hud text-[15px] font-extrabold text-[var(--text)]">
                              {exam.title}
                            </span>
                            <Tag variant={statusBadgeVariant(resolved)}>
                              {formatExamStatusLabel(resolved)}
                            </Tag>
                          </div>
                          <div className="font-mono-oc text-[10px] text-[var(--text3)]">
                            {exam.date}
                            {exam.time ? ` · ${exam.time}` : ''}
                          </div>
                          {exam.desc && (
                            <p className="font-mono-oc text-[11px] text-[var(--text2)] mt-1 break-words">
                              Temas: {exam.desc}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col sm:items-end gap-2">
                          <div className="font-hud text-[22px] font-black leading-none text-[var(--accent)] tabular-nums">
                            {gradeText}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEdit(exam)}
                              aria-label={`Editar examen ${exam.title}`}
                              className="oc-btn oc-btn-ghost !py-1 !px-2.5 !min-h-[28px] !text-[10px]"
                            >
                              <Pencil size={11} />
                              EDITAR
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(exam)}
                              aria-label={`Eliminar examen ${exam.title}`}
                              className="oc-btn oc-btn-danger !py-1 !px-2.5 !min-h-[28px] !text-[10px]"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Subject-Scoped Exam Modal */}
      <Modal
        open={formOpen}
        title={editId ? 'EDITAR EXAMEN' : 'NUEVO EXAMEN'}
        onClose={() => setFormOpen(false)}
        maxWidth={460}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Locked Subject Association */}
          <div className="flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg3)] px-3 py-2">
            <span className="text-[15px]">{subject.icon || '📚'}</span>
            <div className="min-w-0">
              <div className="oc-label">MATERIA ASOCIADA</div>
              <div className="font-hud text-[14px] font-bold truncate" style={{ color: subject.color }}>
                {subject.name}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="subj-exam-title" className="oc-label block mb-1">
              NOMBRE DEL EXAMEN
            </label>
            <input
              id="subj-exam-title"
              type="text"
              className="oc-input"
              placeholder="Ej: Parcial 1, Final Regular..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="subj-exam-type" className="oc-label block mb-1">
                TIPO DE EVALUACIÓN
              </label>
              <select
                id="subj-exam-type"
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
            </div>
            <div>
              <label htmlFor="subj-exam-status" className="oc-label block mb-1">
                ESTADO
              </label>
              <select
                id="subj-exam-status"
                className="oc-select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ExamStatus)}
              >
                <option value="pending">Pendiente</option>
                <option value="prepared">Preparado</option>
                <option value="completed">Completado</option>
                <option value="approved">Aprobado</option>
                <option value="failed">Reprobado</option>
              </select>
            </div>
          </div>

          {typeSel === 'Otro' && (
            <div>
              <label htmlFor="subj-exam-custom-type" className="oc-label block mb-1">
                TIPO PERSONALIZADO
              </label>
              <input
                id="subj-exam-custom-type"
                type="text"
                className="oc-input"
                placeholder="Ej: Coloquio, Defensa..."
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="subj-exam-date" className="oc-label block mb-1">
                FECHA
              </label>
              <input
                id="subj-exam-date"
                type="date"
                className="oc-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="subj-exam-time" className="oc-label block mb-1">
                HORA
              </label>
              <input
                id="subj-exam-time"
                type="time"
                className="oc-input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="subj-exam-topics" className="oc-label block mb-1">
              TEMAS A EVALUAR
            </label>
            <textarea
              id="subj-exam-topics"
              className="oc-textarea min-h-[76px]"
              placeholder="Unidades, capítulos, ejercicios clave..."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="subj-exam-grade" className="oc-label block mb-1">
              NOTA OBTENIDA (OPCIONAL)
            </label>
            <input
              id="subj-exam-grade"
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

          <div className="flex gap-2.5 pt-2">
            <button type="submit" className="oc-btn oc-btn-primary flex-1">
              {editId ? 'GUARDAR EXAMEN' : 'CREAR EXAMEN'}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="oc-btn oc-btn-ghost"
            >
              CANCELAR
            </button>
          </div>
        </form>
      </Modal>

      {/* Explicit Delete Confirmation Modal */}
      <Modal
        open={Boolean(pendingDelete)}
        title="ELIMINAR EXAMEN"
        onClose={() => setPendingDelete(null)}
        maxWidth={400}
      >
        <p className="font-mono-oc text-[12px] text-[var(--text2)] leading-relaxed mb-4">
          ¿Confirmas que deseas eliminar{' '}
          <strong className="text-[var(--text)]">{pendingDelete?.title}</strong> de{' '}
          <strong style={{ color: subject.color }}>{subject.name}</strong>?
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={confirmDelete}
            data-testid="confirm-delete-exam-btn"
            className="oc-btn oc-btn-danger flex-1"
          >
            CONFIRMAR ELIMINACIÓN
          </button>
          <button
            type="button"
            onClick={() => setPendingDelete(null)}
            className="oc-btn oc-btn-ghost"
          >
            CANCELAR
          </button>
        </div>
      </Modal>
    </Panel>
  );
}
