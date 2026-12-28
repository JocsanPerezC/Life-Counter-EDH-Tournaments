import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import * as edh from '@/lib/edh';

vi.mock('@/lib/edh', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(async () => undefined),
  loadAccount: vi.fn(),
  loadTournaments: vi.fn(async () => []),
  loadTable: vi.fn(),
  openGoogle: vi.fn(),
  openSite: vi.fn(),
  finishGoogle: vi.fn(),
}));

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

describe('terminar la partida', () => {
  it('guarda quién ganó, empieza la revancha y la muestra en la lista', () => {
    render(<App />);
    tap('Menú');
    expect(screen.getByRole('button', { name: 'Terminar partida' })).toBeDisabled();
    tap('Cerrar');
    tap('Restar vida a Jugador 2');
    tap('Menú');
    tap('Terminar partida');
    expect(screen.getByRole('button', { name: 'Guardar y revancha' })).toBeDisabled();
    tap('Jugador 3');
    tap('Combo');
    tap('Guardar y revancha');
    expect(screen.getByText('¡Ganó Jugador 3!')).toBeInTheDocument();
    expect(life('Jugador 2')).toBe('40');
    cleanup();
    render(<App />);
    tap('Menú');
    tap('Partidas guardadas');
    tap(/¡Ganó Jugador 3!.*Combo/);
    tap('Borrar esta partida');
    tap('Borrar');
    expect(screen.getByText(/Al terminar una partida/)).toBeInTheDocument();
  });

  it('cuando queda una sola persona la ofrece como ganadora', () => {
    render(<App />);
    tap('Menú');
    tap('2');
    tap('Ficha de Jugador 1');
    for (let hit = 0; hit < 10; hit++) tap('Sumar a Veneno');
    tap('Cerrar');
    tap('Terminar partida');
    expect(screen.getByRole('button', { name: 'Jugador 2', pressed: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Veneno', pressed: true })).toBeInTheDocument();
  });

  it('cambia de lugar solo antes de empezar', () => {
    render(<App />);
    tap('Ficha de Jugador 1');
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Ana' } });
    tap('Jugador 3');
    tap('Ficha de Ana');
    expect(screen.getByText('Cambiar de lugar con')).toBeInTheDocument();
    tap('Sumar a Jugador 1');
    expect(screen.queryByText('Cambiar de lugar con')).toBeNull();
  });
});

describe('la cuenta de EDH-Tournaments', () => {
  const account = {
    id: 'yo',
    nickname: 'Ana',
    decks: [{ id: 'm1', name: 'Mazo azul', commander: { name: 'Talrand', image: 'https://x/t' } }],
    friends: [{ name: 'Luis' }],
  };
  const flush = () => act(async () => undefined);

  it('sin cuenta no se conecta a nada', () => {
    vi.useFakeTimers();
    render(<App />);
    act(() => vi.advanceTimersByTime(5000));
    expect(edh.loadAccount).not.toHaveBeenCalled();
  });

  it('entra, sienta a la persona con su mazo y sale', async () => {
    vi.mocked(edh.signIn).mockResolvedValueOnce('credentials').mockResolvedValueOnce(undefined);
    vi.mocked(edh.loadAccount).mockResolvedValue(account);
    render(<App />);
    tap('Menú');
    tap(/^Iniciar sesión/);
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: ' ana@example.com ' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secreta' } });
    tap('Iniciar sesión');
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent('no coinciden');
    tap('Iniciar sesión');
    await flush();
    expect(edh.signIn).toHaveBeenLastCalledWith('ana@example.com', 'secreta');
    expect(screen.getByText('1 mazo · 1 amigo')).toBeInTheDocument();
    tap('Cerrar');
    tap('Ficha de Jugador 1');
    tap('Ana (tú)');
    tap(/Mazo azul/);
    tap('Cerrar');
    tap('Ficha de Jugador 2');
    tap('Luis');
    tap('Cerrar');
    expect(screen.getByRole('region', { name: 'Ana' })).toHaveTextContent('Talrand');
    expect(screen.getByRole('region', { name: 'Luis' })).toBeInTheDocument();
    tap('Menú');
    tap(/^Ana/);
    tap('Cerrar sesión');
    await flush();
    expect(localStorage.getItem('life-counter.account')).toBe('null');
  });

  it('carga la mesa del torneo y avisa si reemplaza una partida', async () => {
    localStorage.setItem('life-counter.account', JSON.stringify(account));
    vi.mocked(edh.loadTournaments).mockResolvedValue([
      { id: 't', name: 'Liga', slug: 'liga', participant: 'Ana' },
    ]);
    vi.mocked(edh.loadTable)
      .mockResolvedValueOnce('missing')
      .mockResolvedValue({
        round: 2,
        table: 1,
        people: [{ name: 'Ana' }, { name: 'Luis' }, { name: 'Sofi' }],
      });
    render(<App />);
    tap('Restar vida a Jugador 1');
    tap('Menú');
    tap(/^Ana/);
    await flush();
    tap('Cargar mi mesa');
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent('Todavía no tienes una mesa');
    tap('Cargar mi mesa');
    await flush();
    const dialog = screen.getByRole('dialog', { name: '¿Cargar la mesa del torneo?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cargar mi mesa' }));
    expect(screen.getAllByRole('region').map((seat) => seat.getAttribute('aria-label'))).toEqual([
      'Ana',
      'Luis',
      'Sofi',
    ]);
    expect(life('Ana')).toBe('40');
  });
});
