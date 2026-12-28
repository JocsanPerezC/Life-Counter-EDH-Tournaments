import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';

// jsdom puede no traer las ventanas modales nativas.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.open = false;
};

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const life = (name: string) =>
  within(screen.getByRole('region', { name })).getByText(/^-?\d+$/, { selector: 'strong' })
    .textContent;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('life-counter.settings', JSON.stringify({ language: 'es' }));
  history.replaceState(null, '');
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('la mesa', () => {
  it('suma, resta y deshace', () => {
    render(<App />);
    tap('Restar vida a Jugador 1');
    tap('Restar vida a Jugador 1');
    tap('Sumar vida a Jugador 2');
    expect([life('Jugador 1'), life('Jugador 2')]).toEqual(['38', '41']);
    expect(screen.getByText('+1')).toBeInTheDocument();
    tap('Deshacer');
    expect(screen.queryByText('+1')).toBeNull();
    expect([life('Jugador 1'), life('Jugador 2')]).toEqual(['38', '40']);
    tap('Deshacer');
    expect(life('Jugador 1')).toBe('40');
  });

  it('mantener presionado va de 10 en 10', () => {
    vi.useFakeTimers();
    render(<App />);
    const minus = screen.getByRole('button', { name: 'Restar vida a Jugador 1' });
    fireEvent.pointerDown(minus);
    act(() => vi.advanceTimersByTime(1100));
    fireEvent.pointerUp(minus);
    fireEvent.click(minus);
    act(() => vi.advanceTimersByTime(3000));
    expect(life('Jugador 1')).toBe('20');
  });

  it('elige quién empieza, muestra el turno y lo pasa', () => {
    render(<App />);
    tap('¿Quién empieza?');
    expect(screen.getByText('Tu turno')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Turno 1/ })).toBeInTheDocument();
    tap('Pasar turno');
    expect(screen.getByRole('button', { name: /^Turno 2/ })).toBeInTheDocument();
  });

  it('el daño de comandante baja la vida y queda en el historial', () => {
    render(<App />);
    tap('Ficha de Jugador 1');
    tap('Sumar a Jugador 2');
    expect(screen.getByText('Le faltan 20 para quedar fuera')).toBeInTheDocument();
    tap('Cerrar');
    expect(life('Jugador 1')).toBe('39');
    tap('Menú');
    tap('Historial');
    expect(screen.getByText('Comandante de Jugador 2')).toBeInTheDocument();
  });

  it('avisa antes de reiniciar solo si hay algo que perder', () => {
    render(<App />);
    tap('Menú');
    tap('3');
    expect(screen.getAllByRole('region')).toHaveLength(3);
    tap('Restar vida a Jugador 1');
    tap('Menú');
    tap('30');
    expect(screen.getByRole('dialog', { name: '¿Empezar una partida nueva?' })).toBeVisible();
    tap('Cancelar');
    tap('Cerrar');
    expect(life('Jugador 1')).toBe('39');
    tap('Menú');
    tap('Nueva partida');
    tap('Empezar de nuevo');
    expect(life('Jugador 1')).toBe('40');
  });

  it('conserva la partida al volver a abrir', () => {
    render(<App />);
    tap('Restar vida a Jugador 4');
    cleanup();
    render(<App />);
    expect(life('Jugador 4')).toBe('39');
    tap('Deshacer');
    expect(life('Jugador 4')).toBe('40');
  });

  it('cambia de idioma y puede ocultar los turnos', () => {
    render(<App />);
    tap('Menú');
    fireEvent.click(screen.getByRole('switch', { name: 'Turnos y reloj' }));
    tap('English');
    tap('Close');
    expect(document.documentElement.lang).toBe('en');
    expect(screen.queryByRole('button', { name: 'Who goes first?' })).toBeNull();
    expect(screen.getByRole('button', { name: 'History' })).toBeInTheDocument();
  });
});
