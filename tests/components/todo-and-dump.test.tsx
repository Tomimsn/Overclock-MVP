import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DumpPage from '@/app/dump/page';
import TodoPage from '@/app/todo/page';
import { MS_PER_DAY } from '@/domain/brain-dump';
import { toDateKey } from '@/domain/dates';
import { OverclockProvider } from '@/state/OverclockContext';
import { STORAGE_KEYS } from '@/storage/keys';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Brain Dump automatic cleanup, trash recovery & persistence integration', () => {
  it('cleans unpinned notes > 7d on load, preserves pinned & fresh & invalid-timestamp notes, supports trash restore, and creates zero cleanup intervals', async () => {
    const now = Date.now();
    window.localStorage.setItem(
      STORAGE_KEYS.notes,
      JSON.stringify([
        {
          id: 'expired_unpinned',
          text: 'Idea vieja sin fijar',
          timestamp: now - 9 * MS_PER_DAY,
          pinned: false,
          explore: false,
          completed: false,
        },
        {
          id: 'fresh_unpinned',
          text: 'Idea reciente sin fijar',
          timestamp: now - 2 * MS_PER_DAY,
          pinned: false,
          explore: false,
          completed: false,
        },
        {
          id: 'old_pinned',
          text: 'Idea vieja fijada',
          timestamp: now - 60 * MS_PER_DAY,
          pinned: true,
          explore: false,
          completed: false,
        },
        {
          id: 'corrupt_ts',
          text: 'Idea con fecha corrupta',
          timestamp: 'not-a-timestamp',
          pinned: false,
          explore: false,
          completed: false,
        },
      ]),
    );

    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    const user = userEvent.setup();

    render(
      <OverclockProvider>
        <DumpPage />
      </OverclockProvider>,
    );

    // Active view shows fresh, pinned, and corrupt-timestamp notes (NOT the expired unpinned note)
    expect(await screen.findByText('Idea reciente sin fijar')).toBeInTheDocument();
    expect(screen.getByText('Idea vieja fijada')).toBeInTheDocument();
    expect(screen.getByText('Idea con fecha corrupta')).toBeInTheDocument();
    expect(screen.queryByText('Idea vieja sin fijar')).not.toBeInTheDocument();

    // Trash tab shows 1 recoverable item
    const trashTab = screen.getByTestId('dump-filter-trash');
    expect(trashTab).toHaveTextContent('PAPELERA (1)');

    // Open Trash -> expired idea is visible and recoverable
    await user.click(trashTab);
    expect(screen.getByText('Idea vieja sin fijar')).toBeInTheDocument();
    expect(screen.getByText('LIMPIEZA AUTO')).toBeInTheDocument();

    // Restore from Trash -> moves back to active list and pins automatically so it won't re-expire
    await user.click(screen.getByRole('button', { name: 'Restaurar nota' }));
    await user.click(screen.getByRole('button', { name: 'TODAS' }));
    expect(await screen.findByText('Idea vieja sin fijar')).toBeInTheDocument();

    // Verify NO dedicated Brain Dump cleanup interval was registered (ignore Testing Library's 50ms findBy polling)
    const appIntervalDelays = setIntervalSpy.mock.calls
      .map((c) => c[1])
      .filter((d) => d !== 50);
    expect(appIntervalDelays.every((d) => d === 60_000 || d === 300_000)).toBe(true);
  });

  it('persists retention settings (7d -> 3d -> Never), applies new retention on cleanup, and keeps original creation timestamp on edit', async () => {
    const now = Date.now();
    const fiveDaysAgo = now - 5 * MS_PER_DAY;
    window.localStorage.setItem(
      STORAGE_KEYS.notes,
      JSON.stringify([
        {
          id: 'n_5d',
          text: 'Idea de cinco días',
          timestamp: fiveDaysAgo,
          pinned: false,
          explore: false,
          completed: false,
        },
      ]),
    );

    const user = userEvent.setup();
    const { unmount } = render(
      <OverclockProvider>
        <DumpPage />
      </OverclockProvider>,
    );

    // Present under default 7-day retention
    expect(await screen.findByText('Idea de cinco días')).toBeInTheDocument();

    // Edit note inline -> original creation timestamp MUST NOT reset
    await user.click(screen.getByRole('button', { name: 'Editar nota' }));
    const editInput = screen.getByLabelText('Editar texto de la idea');
    await user.clear(editInput);
    await user.type(editInput, 'Idea de cinco días editada{Enter}');
    expect(await screen.findByText('Idea de cinco días editada')).toBeInTheDocument();

    const storedAfterEdit = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.notes) || '[]');
    expect(storedAfterEdit[0].timestamp).toBe(fiveDaysAgo);
    expect(typeof storedAfterEdit[0].updatedAt).toBe('number');

    // Open cleanup panel -> change retention to 3 days -> persists across reload
    await user.click(screen.getByTestId('toggle-dump-cleanup-btn'));
    await user.click(screen.getByTestId('retention-opt-3'));

    const savedSettings = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}');
    expect(savedSettings.dumpRetentionDays).toBe(3);

    // Reload app -> next cleanup applies 3-day retention and moves 5-day-old edited note to trash
    unmount();
    render(
      <OverclockProvider>
        <DumpPage />
      </OverclockProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('dump-filter-trash')).toHaveTextContent('PAPELERA (1)');
    });
    expect(screen.queryByText('Idea de cinco días editada')).not.toBeInTheDocument();

    // Switch to Never -> persists null cleanly
    await user.click(screen.getByTestId('toggle-dump-cleanup-btn'));
    await user.click(screen.getByTestId('retention-opt-never'));
    expect(
      JSON.parse(window.localStorage.getItem(STORAGE_KEYS.settings) || '{}').dumpRetentionDays,
    ).toBeNull();
  });
});

describe('Personal To-Do CRUD, filters, persistence & Brain Dump conversion integration', () => {
  it('supports full To-Do lifecycle (create, edit, complete, reopen, delete, filters, subject) and persists across reload', async () => {
    const todayKey = toDateKey(new Date());
    const tomorrow = new Date(Date.now() + MS_PER_DAY);
    const tomorrowKey = toDateKey(tomorrow);

    window.localStorage.setItem(
      STORAGE_KEYS.subjects,
      JSON.stringify([
        {
          id: 'subj_arq',
          name: 'Arquitectura',
          color: '#00d2be',
          icon: '⚡',
          totalMinutes: 0,
          sessions: 0,
        },
      ]),
    );

    const user = userEvent.setup();
    const { unmount } = render(
      <OverclockProvider>
        <TodoPage />
      </OverclockProvider>,
    );

    await screen.findByTestId('todo-create-form');

    // Create task 1 (Today, High priority, associated with Arquitectura)
    await user.click(screen.getByTestId('todo-toggle-details-btn'));
    await user.type(screen.getByLabelText('Título de nueva tarea'), 'Estudiar pipeline RISC-V');
    await user.type(
      screen.getByLabelText('Descripción opcional de la tarea'),
      'Repasar riesgos de datos',
    );
    fireEvent.change(screen.getByLabelText('FECHA LÍMITE'), { target: { value: todayKey } });
    await user.selectOptions(screen.getByLabelText('PRIORIDAD'), 'high');
    await user.selectOptions(screen.getByLabelText('MATERIA (OPCIONAL)'), 'subj_arq');
    await user.click(screen.getByRole('button', { name: /CREAR TAREA/i }));

    expect(await screen.findByText('Estudiar pipeline RISC-V')).toBeInTheDocument();
    expect(screen.getByText('Repasar riesgos de datos')).toBeInTheDocument();

    // Create task 2 (Upcoming, Low priority)
    await user.type(screen.getByLabelText('Título de nueva tarea'), 'Entregar TP práctico');
    fireEvent.change(screen.getByLabelText('FECHA LÍMITE'), { target: { value: tomorrowKey } });
    await user.selectOptions(screen.getByLabelText('PRIORIDAD'), 'low');
    await user.click(screen.getByRole('button', { name: /CREAR TAREA/i }));

    expect(await screen.findByText('Entregar TP práctico')).toBeInTheDocument();

    // Filter Today vs Upcoming
    await user.click(screen.getByTestId('todo-view-today'));
    expect(screen.getByText('Estudiar pipeline RISC-V')).toBeInTheDocument();
    expect(screen.queryByText('Entregar TP práctico')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('todo-view-upcoming'));
    expect(screen.getByText('Entregar TP práctico')).toBeInTheDocument();
    expect(screen.queryByText('Estudiar pipeline RISC-V')).not.toBeInTheDocument();

    // Edit task 2
    await user.click(screen.getByRole('button', { name: 'Editar tarea Entregar TP práctico' }));
    const editTitle = screen.getByLabelText('Editar título de tarea');
    await user.clear(editTitle);
    await user.type(editTitle, 'Entregar TP final');
    await user.click(screen.getByRole('button', { name: 'GUARDAR CAMBIOS' }));
    expect(await screen.findByText('Entregar TP final')).toBeInTheDocument();

    // Complete task 2 -> moves to Completed tab
    await user.click(screen.getByRole('button', { name: 'Completar tarea Entregar TP final' }));
    await user.click(screen.getByTestId('todo-view-completed'));
    expect(screen.getByText('Entregar TP final')).toBeInTheDocument();

    // Reopen task 2
    await user.click(screen.getByRole('button', { name: 'Reabrir tarea Entregar TP final' }));
    expect(screen.queryByText('Entregar TP final')).not.toBeInTheDocument();

    // Reload -> tasks persist cleanly
    unmount();
    render(
      <OverclockProvider>
        <TodoPage />
      </OverclockProvider>,
    );

    expect(await screen.findByText('Estudiar pipeline RISC-V')).toBeInTheDocument();
    expect(screen.getByText('Entregar TP final')).toBeInTheDocument();

    // Delete task
    await user.click(screen.getByRole('button', { name: 'Eliminar tarea Entregar TP final' }));
    await waitFor(() => {
      expect(screen.queryByText('Entregar TP final')).not.toBeInTheDocument();
    });
  });

  it('converts a Brain Dump note into a To-Do task without deleting the original note and prevents duplicate conversion', async () => {
    const user = userEvent.setup();

    render(
      <OverclockProvider>
        <DumpPage />
        <TodoPage />
      </OverclockProvider>,
    );

    // Capture an idea in Brain Dump
    const dumpInput = screen.getByPlaceholderText('CAPTURA UN PENSAMIENTO...');
    await user.type(dumpInput, 'Practicar parcial de Física II{Enter}');

    expect(await screen.findByText('Practicar parcial de Física II')).toBeInTheDocument();

    // Convert to To-Do via one-click action
    const convertBtn = screen.getByRole('button', { name: 'Convertir idea a tarea To-Do' });
    await user.click(convertBtn);

    // Original Brain Dump entry is preserved AND new To-Do task appears in TodoPage
    await waitFor(() => {
      expect(screen.getAllByText('Practicar parcial de Física II')).toHaveLength(2);
    });
    expect(screen.getByText('DESDE BRAIN DUMP')).toBeInTheDocument();
    expect(screen.getByText('EN TO-DO')).toBeInTheDocument();

    // Convert button is disabled to prevent duplicate conversions
    expect(convertBtn).toBeDisabled();
    const storedTodos = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.todos) || '[]');
    expect(storedTodos).toHaveLength(1);
  });

  it('recovers safely from malformed oc_todos storage without crashing', async () => {
    window.localStorage.setItem(STORAGE_KEYS.todos, '{broken-json');

    render(
      <OverclockProvider>
        <TodoPage />
      </OverclockProvider>,
    );

    expect(
      await screen.findByText(/Todavía no tienes tareas/i),
    ).toBeInTheDocument();
  });
});
