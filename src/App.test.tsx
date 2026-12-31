import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { newGame } from '@/domain/game';
import { freshCounter, setCommander } from '@/domain/lifeCounter';
import * as edh from '@/lib/edh';

vi.mock('@/lib/edh', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(async () => undefined),
  loadAccount: vi.fn(),
  loadTournaments: vi.fn(async () => []),
  loadTournament: vi.fn(),
  sendTableReport: vi.fn(),
  signInWithGoogle: vi.fn(),
  openSite: vi.fn(),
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

  it('la vida y el cambio reciente pueden valer lo mismo', () => {
    vi.useFakeTimers();
    render(<App />);
    const minus = () => tap('Restar vida a Jugador 2');
    for (let step = 0; step < 40; step++) minus();
    act(() => vi.advanceTimersByTime(2000));
    minus();
    minus();
    const seat = screen.getByRole('region', { name: 'Jugador 2' });
    expect(seat.querySelectorAll('.seat__life > *')).toHaveLength(2);
    act(() => vi.advanceTimersByTime(2000));
    expect(seat.querySelector('.seat__life')).toHaveTextContent(/^-2$/);
  });

  it('se puede lanzar un dado tras otro', () => {
    // En los navegadores nuevos, scrollIntoView devuelve una promesa.
    const scroll = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(() => Promise.resolve() as unknown as undefined);
    render(<App />);
    tap('Menú');
    tap('Dado de 20');
    tap('Dado de 6');
    tap('Moneda');
    tap('Cerrar');
    scroll.mockRestore();
    expect(life('Jugador 1')).toBe('40');
  });

  it('al salir el teclado la ficha se endereza, y vuelve a su lado al cerrarlo', () => {
    const view = Object.assign(new EventTarget(), { width: 360, height: 800 });
    vi.stubGlobal('visualViewport', view);
    const resize = (height: number) =>
      act(() => {
        view.height = height;
        view.dispatchEvent(new Event('resize'));
      });
    render(<App />);
    tap('Ficha de Jugador 1');
    const face = () => document.querySelector<HTMLElement>('.sheet__face');
    expect(face()?.style.rotate).toBe('90deg');
    screen.getByLabelText('Nombre').focus();
    resize(500);
    expect(face()?.style.rotate).toBe('0deg');
    expect(face()).not.toHaveClass('is-sideways');
    resize(800);
    expect(face()?.style.rotate).toBe('90deg');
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
    tap('Al azar');
    expect(screen.getByText('Tu turno')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Turno 1/ })).toBeInTheDocument();
    for (let pass = 0; pass < 3; pass++) tap('Pasar turno');
    expect(screen.getByRole('button', { name: /^Turno 1/ })).toBeInTheDocument();
    tap('Pasar turno');
    expect(screen.getByRole('button', { name: /^Turno 2/ })).toBeInTheDocument();
  });

  it('también se puede elegir a mano quién empieza, y corregirlo desde el menú', () => {
    render(<App />);
    const seat = (name: string) => within(screen.getByRole('region', { name }));
    tap('¿Quién empieza?');
    tap('Jugador 3');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(seat('Jugador 3').getByText('Tu turno')).toBeInTheDocument();
    tap('Menú');
    tap('¿Quién empieza?');
    tap('Jugador 2');
    expect(seat('Jugador 2').getByText('Tu turno')).toBeInTheDocument();
    for (let pass = 0; pass < 4; pass++) tap('Pasar turno');
    expect(screen.getByRole('button', { name: /^Turno 2/ })).toBeInTheDocument();
  });

  it('el nombre del comandante solo se ve si falta su arte', () => {
    const game = newGame(
      setCommander(freshCounter(4, 40), 0, { name: 'Talrand, Sky Summoner', image: 'https://x/t' }),
    );
    localStorage.setItem('life-counter.game', JSON.stringify(game));
    render(<App />);
    expect(screen.getByText('Talrand')).toHaveClass('sr-only');
    fireEvent.error(document.querySelector('.seat__art')!);
    expect(document.querySelector('.seat__art')).toBeNull();
    expect(screen.getByText('Talrand')).toHaveClass('seat__commander');
  });

  it('cada jugador tiene su temporizador y avisa cuando se acaba', () => {
    vi.useFakeTimers();
    render(<App />);
    tap('Menú');
    tap('Temporizador');
    tap('Restar a Minutos por jugador');
    expect(screen.getByLabelText('Minutos por jugador')).toHaveTextContent('15');
    for (let step = 0; step < 20; step++) {
      const less = screen.getByRole('button', { name: 'Restar a Minutos por jugador' });
      if (!less.hasAttribute('disabled')) fireEvent.click(less);
    }
    tap('Cerrar');
    tap('¿Quién empieza?');
    tap('Al azar');
    const mine = () => screen.getByText('Tu turno').parentElement;
    act(() => vi.advanceTimersByTime(20_000));
    expect(mine()).toHaveTextContent('00:40');
    expect(screen.getAllByText('01:00')).toHaveLength(3);
    act(() => vi.advanceTimersByTime(45_000));
    expect(mine()).toHaveTextContent('−00:05');
    expect(screen.getByText(/^Se acabó el tiempo de/)).toBeInTheDocument();
    tap('Pasar turno');
    expect(mine()).toHaveTextContent('01:00');
  });

  it('turnos y tiempo se apagan por separado', () => {
    vi.useFakeTimers();
    render(<App />);
    const flip = (name: string) => {
      tap('Menú');
      fireEvent.click(screen.getByRole('switch', { name }));
      tap('Cerrar');
    };
    // Solo turnos: nada de tiempo en la mesa.
    flip('Tiempo');
    tap('¿Quién empieza?');
    tap('Al azar');
    expect(screen.getByText('Turno 1')).toBeInTheDocument();
    expect(document.querySelector('time')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pasar turno' })).toBeInTheDocument();
    tap('Menú');
    tap('Nueva partida');
    tap('Empezar de nuevo');
    // Solo tiempo: uno para toda la mesa, que se inicia a mano.
    flip('Turnos');
    flip('Tiempo');
    expect(screen.queryByRole('button', { name: '¿Quién empieza?' })).toBeNull();
    tap(/Iniciar tiempo/);
    act(() => vi.advanceTimersByTime(65_000));
    expect([...document.querySelectorAll('time')].map((time) => time.textContent)).toEqual([
      '01:05',
    ]);
    tap(/Pausar/);
    act(() => vi.advanceTimersByTime(65_000));
    expect(screen.getByRole('button', { name: /Seguir/ })).toHaveTextContent('01:05');
  });

  it('lo de EDH-Tournaments va de primero en el menú', () => {
    render(<App />);
    tap('Menú');
    const buttons = [...document.querySelectorAll('.sheet__body button')];
    expect(buttons[0]).toHaveTextContent('EDH-Tournaments');
    expect(screen.queryByText('Iniciar sesión')).toBeNull();
    tap(/^EDH-Tournaments/);
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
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

  it('la ficha se abre derecha para quien tiene el teléfono inclinado', () => {
    render(<App />);
    const rotation = () =>
      document
        .querySelector('.sheet__face')
        ?.getAttribute('style')
        ?.match(/\d+deg/)?.[0];
    const tilt = (beta: number, gamma: number) =>
      window.dispatchEvent(Object.assign(new Event('deviceorientation'), { beta, gamma }));
    tap('Ficha de Jugador 1');
    expect(rotation()).toBe('90deg');
    tap('Cerrar');
    tilt(-50, 0);
    tap('Ficha de Jugador 1');
    expect(rotation()).toBe('180deg');
    tap('Cerrar');
    tilt(2, 1);
    tap('Ficha de Jugador 1');
    expect(rotation()).toBe('90deg');
  });

  it('cuenta maná y storm, y los vacía al pasar el turno', () => {
    render(<App />);
    tap('¿Quién empieza?');
    tap('Al azar');
    tap(/^Maná y storm/);
    tap('Sumar a Rojo');
    tap('Sumar a Rojo');
    tap('Sumar a Azul');
    tap('Restar a Azul');
    tap(/^Sumar a Storm/);
    tap('Cerrar');
    expect(
      screen.getByRole('button', { name: 'Maná y storm: 2 de maná, storm 1' }),
    ).toBeInTheDocument();
    tap(/^Maná y storm/);
    tap('Vaciar maná (2)');
    tap('Cerrar');
    tap('Maná y storm: 0 de maná, storm 1');
    tap('Cerrar');
    tap('Pasar turno');
    expect(
      screen.getByRole('button', { name: 'Maná y storm: 0 de maná, storm 0' }),
    ).toBeInTheDocument();
  });

  it('agrega contadores propios y se quitan al llegar a 0', () => {
    render(<App />);
    tap('Ficha de Jugador 1');
    tap('Tesoros');
    tap('Sumar a Tesoros');
    fireEvent.change(screen.getByLabelText('Nombre del contador'), { target: { value: 'Zombis' } });
    tap('Agregar');
    tap('Bendición de la Ciudad');
    tap('Cerrar');
    const seat = within(screen.getByRole('region', { name: 'Jugador 1' }));
    expect(seat.getByLabelText('Tesoros 2')).toBeInTheDocument();
    expect(seat.getByLabelText('Zombis 1')).toBeInTheDocument();
    expect(seat.getByLabelText('Bendición de la Ciudad')).toBeInTheDocument();
    tap('Ficha de Jugador 1');
    tap('Restar a Zombis');
    tap('Quitar Zombis');
    expect(screen.queryByText('Zombis')).toBeNull();
  });

  it('cuenta los mulligans y dice con cuántas cartas se empieza', () => {
    render(<App />);
    tap('Ficha de Jugador 1');
    for (const cards of [7, 7]) tap(`Sumar a Mulligans, Empieza con ${cards} cartas`);
    expect(screen.getByLabelText('Mulligans, Empieza con 6 cartas')).toHaveTextContent('2');
    tap('Cerrar');
    tap('Menú');
    fireEvent.click(screen.getByRole('switch', { name: 'Primer mulligan gratis' }));
    tap('Cerrar');
    tap('Ficha de Jugador 1');
    expect(screen.getByLabelText('Mulligans, Empieza con 5 cartas')).toHaveTextContent('2');
    tap('Cerrar');
    tap('Menú');
    tap('Historial');
    expect(screen.getByText('Mulligans')).toBeInTheDocument();
  });

  it('marca si es de día o de noche y lo anota', () => {
    render(<App />);
    tap('Menú');
    tap('Noche');
    tap('Cerrar');
    tap('Menú. Noche');
    tap('Historial');
    expect(screen.getByText('Se hizo de noche')).toBeInTheDocument();
    tap('Deshacer el último cambio');
    tap('Cerrar');
    expect(screen.getByRole('button', { name: 'Menú' })).toBeInTheDocument();
  });

  it('busca una carta y muestra su texto y sus aclaraciones', async () => {
    const ring = { id: 'x1', name: 'Sol Ring', type_line: 'Artifact', mana_cost: '{1}' };
    const card = { ...ring, oracle_text: '{T}: Add {C}{C}.', legalities: { commander: 'legal' } };
    const spanish = { ...card, printed_name: 'Anillo solar', printed_text: '{T}: Agrega {C}{C}.' };
    const fetcher = vi.fn(async (url: string) => {
      const data = url.includes('/rulings')
        ? [{ published_at: '2020-01-01', comment: 'Es una habilidad de maná.' }]
        : [{ ...card, id: 'x2', name: 'Solar Ringer' }, spanish];
      return { ok: true, status: 200, json: async () => ({ data }) };
    });
    vi.stubGlobal('fetch', fetcher);
    render(<App />);
    tap('Menú');
    tap('Buscar una carta');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'anillo solar' } });
    const results = await screen.findAllByRole('listitem', undefined, { timeout: 2000 });
    expect(results.filter((item) => item.closest('.is-cards'))[0]).toHaveTextContent(
      'Anillo solar',
    );
    tap(/^Anillo solar/);
    expect(screen.getByText('Legal en Commander')).toBeInTheDocument();
    expect(await screen.findByText('Es una habilidad de maná.')).toBeInTheDocument();
    expect(screen.getByText('Texto en español')).toBeInTheDocument();
    tap('Volver a la búsqueda');
    expect(screen.getByRole('searchbox')).toHaveValue('anillo solar');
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
    fireEvent.click(screen.getByRole('switch', { name: 'Turnos' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Tiempo' }));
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
    tap(/^EDH-Tournaments/);
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: ' ana@example.com ' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'secreta' } });
    tap('Iniciar sesión');
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent('no coinciden');
    tap('Iniciar sesión');
    await flush();
    expect(edh.signIn).toHaveBeenLastCalledWith('ana@example.com', 'secreta');
    expect(screen.getByText('Ana · 1 mazo · 1 amigo')).toBeInTheDocument();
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
    tap(/^EDH-Tournaments/);
    tap('Cerrar sesión');
    await flush();
    expect(localStorage.getItem('life-counter.account')).toBe('null');
  });

  const player = (id: string, name: string) => ({ id, name, hasAccount: true });
  const detail = {
    id: 't',
    name: 'Liga',
    format: 'Commander',
    tracksKills: true,
    tracksFirstBlood: true,
    winMethods: ['combo' as const],
    me: 'p1',
    freeTables: false,
    players: [
      player('p4', 'Beto'),
      player('p1', 'Ana'),
      player('p2', 'Luis'),
      player('p3', 'Sofi'),
    ],
    table: {
      podId: 'pod',
      round: 2,
      number: 1,
      playerIds: ['p1', 'p2', 'p3'],
      saved: false,
      reported: false,
    },
  };
  const openTournament = async () => {
    localStorage.setItem('life-counter.account', JSON.stringify(account));
    vi.mocked(edh.loadAccount).mockResolvedValue(account);
    vi.mocked(edh.loadTournaments).mockResolvedValue([{ id: 't', name: 'Liga' }]);
    render(<App />);
    tap('Menú');
    tap(/^EDH-Tournaments/);
    await flush();
    tap('Entrar al torneo');
  };
  /** Entra, y al iniciar la ronda cada quien elige su asiento. */
  const sit = async (...names: string[]) => {
    await openTournament();
    await look();
    names.forEach((name, seat) => {
      fireEvent.click(within(seatAt(seat + 1)).getByText('Elegir jugador'));
      tap(name);
    });
    tap(/Listo/);
    tap('Cerrar');
  };
  const seatAt = (number: number) => screen.getByRole('region', { name: `Asiento ${number}` });
  /** La app pregunta por la mesa apenas se entra. */
  const look = () => act(async () => void (await new Promise((done) => setTimeout(done, 5))));
  const seats = () => screen.getAllByRole('region').map((seat) => seat.getAttribute('aria-label'));

  it('espera a que inicie la ronda y cada quien elige su asiento', async () => {
    vi.mocked(edh.loadTournament)
      .mockResolvedValueOnce({ ...detail, table: undefined })
      .mockRejectedValueOnce(new Error('sin conexión'))
      .mockResolvedValue(detail);
    render(<App />);
    tap('Restar vida a Jugador 1');
    cleanup();
    await openTournament();
    tap('Entrar');
    await look();
    expect(screen.getByText('Esperando a que inicie la ronda')).toBeInTheDocument();
    // El contador no se puede usar mientras tanto.
    expect(screen.queryByRole('button', { name: /^Restar vida/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Menú' })).toBeNull();
    tap('Revisar ahora');
    await flush();
    expect(screen.getByText('Sin conexión')).toBeInTheDocument();
    tap('Revisar ahora');
    await flush();
    fireEvent.click(within(seatAt(2)).getByText('Elegir jugador'));
    expect(screen.queryByRole('button', { name: 'Beto' })).toBeNull();
    tap('Ana (tú)');
    expect(screen.getByRole('button', { name: /1 de 3/ })).toBeDisabled();
    fireEvent.click(within(seatAt(1)).getByText('Elegir jugador'));
    expect(screen.queryByRole('button', { name: 'Ana (tú)' })).toBeNull();
    tap('Sofi');
    expect(seatAt(3)).toHaveTextContent('Luis');
    tap(/Listo/);
    expect(screen.getByRole('dialog', { name: '¿Quién empieza?' })).toBeInTheDocument();
    tap('Sofi');
    expect(seats()).toEqual(['Sofi', 'Ana', 'Luis']);
    expect(life('Sofi')).toBe('40');
    expect(screen.getByText('Ronda 2, mesa 1')).toBeInTheDocument();
  });

  it('en mesas libres espera su próxima mesa y no habla de rondas', async () => {
    const free = { ...detail, freeTables: true };
    vi.mocked(edh.loadTournament)
      .mockResolvedValueOnce({ ...free, table: undefined })
      .mockResolvedValue({ ...free, table: { ...detail.table, round: 0, number: 4 } });
    await openTournament();
    await look();
    expect(screen.getByText('Esperando tu próxima mesa')).toBeInTheDocument();
    expect(screen.queryByText(/ronda/i)).toBeNull();
    tap('Revisar ahora');
    await flush();
    expect(screen.getByText('Mesa 4')).toBeInTheDocument();
    expect(screen.queryByText(/ronda/i)).toBeNull();
  });

  it('salir del torneo devuelve la partida que estaba abierta', async () => {
    vi.mocked(edh.loadTournament).mockResolvedValue({
      ...detail,
      table: { ...detail.table, reported: true },
    });
    render(<App />);
    tap('Restar vida a Jugador 1');
    cleanup();
    await openTournament();
    tap('Entrar');
    await look();
    expect(screen.getByText('Tu mesa ya envió su resultado')).toBeInTheDocument();
    cleanup();
    // Al volver a abrir la app sigue en el torneo.
    render(<App />);
    await look();
    tap('Usar este celular igual');
    expect(seatAt(1)).toBeInTheDocument();
    tap('Salir');
    expect(life('Jugador 1')).toBe('39');
  });

  it('juega la mesa oficial, envía el resultado y lo corrige', async () => {
    vi.mocked(edh.loadTournament).mockResolvedValue(detail);
    vi.mocked(edh.sendTableReport).mockReset().mockRejectedValue(new Error('sin conexión'));
    await sit('Ana (tú)', 'Luis');
    expect(seats()).toEqual(['Ana', 'Luis', 'Sofi']);
    expect(screen.getByText('Ronda 2, mesa 1')).toBeInTheDocument();
    tap('Ficha de Luis');
    expect(screen.queryByLabelText('Nombre')).toBeNull();
    tap('Cerrar');
    tap('Restar vida a Sofi');
    tap('Menú');
    tap('Terminar partida');
    const winner = (name: string) =>
      fireEvent.click(within(screen.getByRole('group', { name: '¿Quién ganó?' })).getByText(name));
    winner('Ana');
    expect(screen.queryByRole('button', { name: 'Combate' })).toBeNull();
    tap('Combo');
    tap('Sumar a Ana, Puntos');
    tap('Sumar a Ana, Kills');
    tap('Sumar a Ana, Kills');
    expect(screen.getByRole('button', { name: 'Sumar a Ana, Kills' })).toBeDisabled();
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Primera sangre' })).getByText('Luis'),
    );
    tap('Enviar resultado');
    expect(screen.getByText('¡Ganó Ana!')).toBeInTheDocument();
    await flush();
    expect(edh.sendTableReport).toHaveBeenCalledTimes(1);
    expect(vi.mocked(edh.sendTableReport).mock.calls[0][0]).toMatchObject({
      table: { podId: 'pod', account: 'yo' },
      seats: [{ player: 'p1' }, { player: 'p2' }, { player: 'p3' }],
      draft: { winners: [0], method: 'combo', points: [1, 0, 0], kills: [2, 0, 0], firstBlood: 1 },
      summary: { startingLife: 40, players: [{ id: 'p1' }, { id: 'p2' }, { id: 'p3', life: 39 }] },
    });
    // El contador vuelve a esperar, y el resultado sigue pendiente aunque falló.
    await look();
    expect(screen.getByText('Falta enviar el resultado')).toBeInTheDocument();
    expect(screen.getByText(/^Falta enviarlo/)).toBeInTheDocument();

    vi.mocked(edh.sendTableReport).mockReset().mockResolvedValue('sent');
    await act(async () => void window.dispatchEvent(new Event('online')));
    expect(screen.getByText('Resultado enviado')).toBeInTheDocument();
    tap('Corregir resultado');
    expect(screen.getByRole('button', { name: 'Enviar corrección' })).toBeDisabled();
    winner('Luis');
    tap('Enviar corrección');
    await flush();
    expect(vi.mocked(edh.sendTableReport).mock.lastCall?.[0].draft.winners).toEqual([1]);
    expect(edh.sendTableReport).toHaveBeenCalledTimes(2);
    const dialog = within(screen.getByRole('dialog', { name: 'Resultado de la mesa' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Cerrar' }));
    // La X deja solo la espera; el resultado sigue a mano.
    tap('Cerrar');
    expect(screen.getByText('Esperando la próxima ronda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver resultado' })).toBeInTheDocument();
    tap('Salir del torneo');
    tap('Menú');
    tap(/^EDH-Tournaments/);
    expect(
      await screen.findByRole('button', { name: /Resultado de la mesa.*enviado/ }),
    ).toBeVisible();
    tap('Cerrar');
    tap('Menú');
    tap('Partidas guardadas');
    expect(screen.getByText('Liga · Ronda 2, mesa 1')).toBeInTheDocument();
  });

  it('se puede dejar la mesa del torneo sin perder la partida', async () => {
    vi.mocked(edh.loadTournament).mockResolvedValue(detail);
    await sit('Ana (tú)', 'Luis');
    tap('Restar vida a Ana');
    tap('Menú');
    tap(/^EDH-Tournaments/);
    tap('Dejar de usarla para el torneo');
    tap('Dejarla');
    tap('Cerrar');
    expect(life('Ana')).toBe('39');
    expect(screen.queryByText('Ronda 2, mesa 1')).toBeNull();
    tap('Menú');
    tap('Terminar partida');
    expect(screen.getByRole('button', { name: 'Guardar y revancha' })).toBeInTheDocument();
  });
});

describe('los formatos', () => {
  const card = (id: string, type: string, text: string, spanish?: string) => ({
    id,
    type,
    text,
    ...(spanish ? { spanish: { name: spanish, type, text: `Texto de ${spanish}` } } : {}),
  });
  const store = (mode: string, cards: unknown[]) =>
    localStorage.setItem(`life-counter.cards.${mode}`, JSON.stringify({ at: Date.now(), cards }));
  const choose = async (format: string) => {
    render(<App />);
    tap('Menú');
    await act(async () => tap(format));
  };
  /** El primer número que pide la app sale en este orden; los demás, en 0. */
  const luck = (...values: number[]) =>
    vi.spyOn(crypto, 'getRandomValues').mockImplementation((list) => {
      (list as Uint32Array)[0] = values.shift() ?? 0;
      return list;
    });
  afterEach(() => vi.restoreAllMocks());

  it('si todos quedan fuera a la vez, propone el empate', () => {
    render(<App />);
    tap('Menú');
    for (let step = 1; step < 40; step++) tap('Sumar a Cantidad');
    tap(/^Todos pierden 40/);
    tap('Terminar en empate');
    expect(screen.getByRole('button', { name: 'Empate' })).toHaveAttribute('aria-pressed', 'true');
    tap('Guardar y revancha');
    expect(life('Jugador 1')).toBe('40');
  });

  it('Commander sigue sin franja, y los de 20 de vida no llevan daño de comandante', async () => {
    await choose('Oathbreaker');
    expect(document.querySelector('.mode')).toBeNull();
    expect(life('Jugador 1')).toBe('20');
    tap('Ficha de Jugador 1');
    expect(screen.queryByText('Daño de comandante recibido')).toBeNull();
    expect(screen.getByText('Hechizo insignia')).toBeInTheDocument();
  });

  it('en Planechase tira el dado, viaja y se puede deshacer', async () => {
    store('planechase', [card('Akoum', 'Plane', 'a', 'Akoum uno'), card('Bant', 'Plane', 'b')]);
    await choose('Planechase');
    const strip = () => within(screen.getByRole('region', { name: 'Planechase' }));
    const before = strip().getByText(/Akoum uno|Bant/).textContent;
    luck(0);
    tap(/^Tirar dado/);
    expect(screen.getByText('Dejan este plano y van al siguiente.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Tirar otra vez/ })).toHaveTextContent(
      'cuesta 1 de maná',
    );
    tap('Viajar');
    tap('Cerrar');
    const after = strip().getByText(/Akoum uno|Bant/).textContent;
    expect(after).not.toBe(before);
    tap('Menú');
    tap('Historial');
    expect(screen.getByText(`Viajaron a ${after}`)).toBeInTheDocument();
    expect(screen.getByText('Dado planar: Viajar')).toBeInTheDocument();
    tap('Cerrar');
    tap('Deshacer');
    expect(strip().getByText(/Akoum uno|Bant/).textContent).toBe(before);
  });

  it('en Archenemy se elige al villano, el equipo comparte la vida y ganan juntos', async () => {
    store('archenemy', [card('Plot', 'Ongoing Scheme', 'x', 'Complot')]);
    await choose('Archenemy');
    tap('Elegir');
    tap('Jugador 3');
    tap('Listo');
    expect([1, 2, 3, 4].map((seat) => life(`Jugador ${seat}`))).toEqual(['60', '60', '60', '60']);
    tap('Empieza Jugador 3');
    tap('Revelar plan');
    expect(screen.getByText('Texto de Complot')).toBeInTheDocument();
    tap('Quitar Complot');
    tap('Listo');
    tap('Restar vida a Jugador 1');
    expect([1, 2, 3, 4].map((seat) => life(`Jugador ${seat}`))).toEqual(['59', '59', '60', '59']);
    tap('Pasar turno');
    expect(screen.getAllByText('Tu turno')).toHaveLength(3);
    // El reloj del equipo corre igual para los tres.
    await act(() => new Promise((done) => setTimeout(done, 1300)));
    for (const seat of [1, 2, 4])
      expect(screen.getByRole('region', { name: `Jugador ${seat}` })).toHaveTextContent('00:01');
    tap('Menú');
    for (let step = 1; step < 60; step++) tap('Sumar a Cantidad');
    tap(/^Cada rival pierde/);
    expect([1, 3].map((seat) => life(`Jugador ${seat}`))).toEqual(['59', '0']);
    tap('Terminar partida');
    expect(
      [1, 2, 3, 4].map((seat) =>
        screen.getByRole('button', { name: `Jugador ${seat}` }).getAttribute('aria-pressed'),
      ),
    ).toEqual(['true', 'true', 'false', 'true']);
  });

  it('en Bounty la recompensa sale en el turno 3 y la cobra quien juega', async () => {
    store('bounty', [card('Sleepy Sovka', 'Card', 'x'), card('The Outsider', 'Card', 'x')]);
    await choose('Bounty');
    tap('¿Quién empieza?');
    tap('Al azar');
    expect(screen.getByText('Sin recompensa por ahora')).toBeInTheDocument();
    for (let pass = 0; pass < 9; pass++) tap('Pasar turno');
    expect(screen.getByText('Se busca · paga 2 Tesoros')).toBeInTheDocument();
    tap('Cobrar');
    tap(/la cobró$/);
    expect(screen.getByText('Sin recompensa por ahora')).toBeInTheDocument();
    tap('Deshacer');
    expect(screen.getByText('Se busca · paga 2 Tesoros')).toBeInTheDocument();
  });

  it('sin conexión avisa y deja reintentar, sin frenar la partida', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network')));
    await choose('Planechase');
    expect(screen.getByText('No se pudieron bajar las cartas')).toBeInTheDocument();
    tap('Restar vida a Jugador 1');
    expect(life('Jugador 1')).toBe('39');
    store('planechase', [card('Akoum', 'Plane', 'a')]);
    await act(async () => tap('Reintentar'));
    expect(screen.getByText('Akoum')).toBeInTheDocument();
  });
});
