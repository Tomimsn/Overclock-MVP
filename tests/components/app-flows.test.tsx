import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DumpPage from '@/app/dump/page';
import SubjectsPage from '@/app/subjects/page';
import { OverclockProvider } from '@/state/OverclockContext';

// Mock Chart.js canvas operations for jsdom
vi.mock('chart.js', () => {
  class MockChart {
    static register() {}
    destroy() {}
  }
  return {
    Chart: MockChart,
    ArcElement: {},
    BarController: {},
    BarElement: {},
    CategoryScale: {},
    DoughnutController: {},
    Filler: {},
    LinearScale: {},
    LineController: {},
    LineElement: {},
    PieController: {},
    PointElement: {},
    Tooltip: {},
  };
});

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('Brain Dump integration & XSS safety', () => {
  it('captures a note once on Enter (fixes BUG-09) and escapes HTML payloads safely (fixes XSS)', async () => {
    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <DumpPage />
      </OverclockProvider>,
    );

    const input = screen.getByPlaceholderText('CAPTURA UN PENSAMIENTO...');
    const payload = '<img src=x onerror=alert(1)> Revisar derivadas';
    await user.type(input, `${payload}{Enter}`);

    const matches = await screen.findAllByText(payload);
    expect(matches).toHaveLength(1);
    expect(document.querySelector('img')).toBeNull();
    expect(screen.getByText('1 NOTAS')).toBeInTheDocument();
  });
});

describe('Subjects CRUD integration', () => {
  it('creates, edits, and deletes a subject cleanly', async () => {
    const user = userEvent.setup();
    render(
      <OverclockProvider>
        <SubjectsPage />
      </OverclockProvider>,
    );

    await user.click(screen.getByRole('button', { name: /AGREGAR MATERIA/i }));
    await user.type(screen.getByLabelText(/NOMBRE DE LA MATERIA/i), 'Álgebra Lineal');
    await user.click(screen.getByRole('button', { name: /DESPLEGAR MATERIA/i }));

    expect(await screen.findByText('Álgebra Lineal')).toBeInTheDocument();

    // Edit subject (fixes BUG-16)
    await user.click(screen.getByRole('button', { name: 'Editar Álgebra Lineal' }));
    const editInput = screen.getByLabelText(/NOMBRE DE LA MATERIA/i);
    await user.clear(editInput);
    await user.type(editInput, 'Álgebra II');
    await user.click(screen.getByRole('button', { name: /GUARDAR CAMBIOS/i }));

    expect(await screen.findByText('Álgebra II')).toBeInTheDocument();
    expect(screen.queryByText('Álgebra Lineal')).not.toBeInTheDocument();

    // Delete subject
    await user.click(screen.getByRole('button', { name: 'Eliminar Álgebra II' }));
    await user.click(screen.getByRole('button', { name: /^ELIMINAR$/i }));
    expect(screen.queryByText('Álgebra II')).not.toBeInTheDocument();
  });
});
