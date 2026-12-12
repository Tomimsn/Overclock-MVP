import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SubjectsPage from '@/app/subjects/page';
import { OverclockProvider } from '@/state/OverclockContext';
import { STORAGE_KEYS } from '@/storage/keys';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('Module 2 — Subject-Scoped Exams & Relational Integrity', () => {
  it('supports subjects without exams, creates multiple exams inside one subject, edits, deletes with confirmation, and persists', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <OverclockProvider>
        <SubjectsPage />
      </OverclockProvider>,
    );

    // 1. Create two subjects (Física I and Química)
    await user.click(screen.getByRole('button', { name: /AGREGAR MATERIA/i }));
    await user.type(screen.getByLabelText(/NOMBRE DE LA MATERIA/i), 'Física I');
    await user.click(screen.getByRole('button', { name: /DESPLEGAR MATERIA/i }));
    expect(await screen.findByText('Física I')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /AGREGAR MATERIA/i }));
    await user.type(screen.getByLabelText(/NOMBRE DE LA MATERIA/i), 'Química');
    await user.click(screen.getByRole('button', { name: /DESPLEGAR MATERIA/i }));
    expect(await screen.findByText('Química')).toBeInTheDocument();

    // Subject without exams displays clean empty indicator
    expect(screen.getAllByText('Sin evaluaciones próximas').length).toBeGreaterThanOrEqual(2);

    // 2. Open Física I's exams panel
    await user.click(screen.getByRole('button', { name: 'Gestionar exámenes de Física I' }));
    expect(screen.getByTestId('subject-exams-panel')).toBeInTheDocument();
    expect(
      screen.getByText(/Esta materia todavía no tiene exámenes cargados/i),
    ).toBeInTheDocument();

    // 3. Create a Midterm (Parcial) inside Física I
    await user.click(screen.getByTestId('add-subject-exam-btn'));
    await user.type(screen.getByLabelText(/NOMBRE DEL EXAMEN/i), 'Primer Parcial');
    await user.selectOptions(screen.getByLabelText(/TIPO DE EVALUACIÓN/i), 'Parcial');
    await user.selectOptions(screen.getByLabelText(/ESTADO/i), 'prepared');
    await user.type(screen.getByLabelText(/FECHA/i), '2027-05-15');
    await user.type(screen.getByLabelText(/TEMAS A EVALUAR/i), 'Cinemática y Dinámica');
    await user.click(screen.getByRole('button', { name: /CREAR EXAMEN/i }));

    expect(await screen.findByText('Primer Parcial')).toBeInTheDocument();
    expect(screen.getByText(/Temas: Cinemática y Dinámica/i)).toBeInTheDocument();
    expect(screen.getByText('PREPARADO')).toBeInTheDocument();

    // 4. Create a Final exam inside Física I
    await user.click(screen.getByTestId('add-subject-exam-btn'));
    await user.type(screen.getByLabelText(/NOMBRE DEL EXAMEN/i), 'Final Regular');
    await user.selectOptions(screen.getByLabelText(/TIPO DE EVALUACIÓN/i), 'Final');
    await user.type(screen.getByLabelText(/FECHA/i), '2027-07-20');
    await user.click(screen.getByRole('button', { name: /CREAR EXAMEN/i }));

    expect(await screen.findByText('Final Regular')).toBeInTheDocument();

    // 5. Verify Química has 0 exams (strict subject scoping!)
    await user.click(screen.getByRole('button', { name: 'Gestionar exámenes de Química' }));
    expect(
      screen.getByText(/Esta materia todavía no tiene exámenes cargados/i),
    ).toBeInTheDocument();
    expect(screen.queryByText('Primer Parcial')).not.toBeInTheDocument();

    // 6. Edit Primer Parcial in Física I
    await user.click(screen.getByRole('button', { name: 'Gestionar exámenes de Física I' }));
    await user.click(screen.getByRole('button', { name: 'Editar examen Primer Parcial' }));
    const titleInput = screen.getByLabelText(/NOMBRE DEL EXAMEN/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Parcial 1 Corregido');
    await user.click(screen.getByRole('button', { name: /GUARDAR EXAMEN/i }));
    expect(await screen.findByText('Parcial 1 Corregido')).toBeInTheDocument();

    // 7. Reload and confirm exams persist linked to Física I
    unmount();
    render(
      <OverclockProvider>
        <SubjectsPage />
      </OverclockProvider>,
    );

    await user.click(await screen.findByRole('button', { name: 'Gestionar exámenes de Física I' }));
    expect(await screen.findByText('Parcial 1 Corregido')).toBeInTheDocument();
    expect(screen.getByText('Final Regular')).toBeInTheDocument();

    // 8. Delete Final Regular with explicit confirmation modal
    await user.click(screen.getByRole('button', { name: 'Eliminar examen Final Regular' }));
    expect(screen.getByTestId('confirm-delete-exam-btn')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-delete-exam-btn'));
    await waitFor(() => {
      expect(screen.queryByText('Final Regular')).not.toBeInTheDocument();
    });
  });

  it('preserves legacy orphaned exams safely and allows reassigning them to a subject', async () => {
    window.localStorage.setItem(
      STORAGE_KEYS.subjects,
      JSON.stringify([{ id: 'sub_math', name: 'Análisis I', color: '#00e5ff', icon: '📐' }]),
    );
    window.localStorage.setItem(
      STORAGE_KEYS.exams,
      JSON.stringify([
        {
          id: 'ex_legacy_1',
          title: 'Parcial Heredado',
          subjectId: '',
          desc: 'Límites',
          date: '2027-06-10',
          time: '09:00',
          type: 'Parcial',
          status: 'pending',
          grade: null,
        },
      ]),
    );

    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <SubjectsPage />
      </OverclockProvider>,
    );

    // Recovery banner appears with zero data loss
    expect(await screen.findByTestId('orphaned-exams-banner')).toBeInTheDocument();
    expect(screen.getByText('Parcial Heredado')).toBeInTheDocument();

    // Reassign to Análisis I -> banner disappears and exam lives inside Análisis I
    await user.selectOptions(
      screen.getByLabelText('Asignar materia para Parcial Heredado'),
      'sub_math',
    );
    await waitFor(() => {
      expect(screen.queryByTestId('orphaned-exams-banner')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Gestionar exámenes de Análisis I' }));
    expect(await screen.findByText('Parcial Heredado')).toBeInTheDocument();
  });
});
