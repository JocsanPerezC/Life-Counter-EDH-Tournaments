import { describe, expect, it } from 'vitest';
import {
  changeCasts,
  changeCommanderDamage,
  changeLife,
  changeCount,
  changeExtra,
  removeExtra,
  setDaytime,
  toggleBlessing,
  freshCounter,
  highestCommanderDamage,
  outReason,
  renameSeat,
  restoreCounter,
  setPartner,
  toggleHolder,
} from '@/domain/lifeCounter';

describe('lifeCounter', () => {
  it('empieza cada asiento con la vida inicial y sin contadores', () => {
    const state = freshCounter(4, 40);
    expect(state.seats).toHaveLength(4);
    expect(state.seats[0]).toEqual({
      life: 40,
      mulligans: 0,
      poison: 0,
      energy: 0,
      experience: 0,
      rad: 0,
      extras: [],
      blessing: false,
      partner: false,
      casts: [0, 0],
      damage: [
        [0, 0],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
    });
  });

  it('el daño de comandante también resta vida y elimina al llegar a 21', () => {
    let state = freshCounter(4, 40);
    state = changeCommanderDamage(state, 0, 2, 0, 15);
    expect(state.seats[0].damage[2]).toEqual([15, 0]);
    expect(state.seats[0].life).toBe(25);
    expect(outReason(state.seats[0])).toBeUndefined();
    state = changeCommanderDamage(state, 0, 2, 0, 6);
    expect(state.seats[0].life).toBe(19);
    expect(outReason(state.seats[0])).toBe('commander');
    expect(highestCommanderDamage(state.seats[0])).toBe(21);
  });

  it('corregir el daño devuelve la vida y nunca baja de 0', () => {
    let state = changeCommanderDamage(freshCounter(2, 40), 1, 0, 0, 3);
    state = changeCommanderDamage(state, 1, 0, 0, -5);
    expect(state.seats[1].damage[0]).toEqual([0, 0]);
    expect(state.seats[1].life).toBe(40);
  });

  it('separa el daño de cada comandante y no acepta daño propio', () => {
    let state = setPartner(freshCounter(3, 40), 1, true);
    state = changeCommanderDamage(state, 0, 1, 1, 4);
    expect(state.seats[0].damage[1]).toEqual([0, 4]);
    expect(changeCommanderDamage(state, 0, 0, 0, 5)).toBe(state);
  });

  it('elimina por vida o por 10 de veneno', () => {
    let state = changeLife(freshCounter(2, 20), 0, -20);
    expect(outReason(state.seats[0])).toBe('life');
    state = changeCount(freshCounter(2, 20), 1, 'poison', 10);
    expect(outReason(state.seats[1])).toBe('poison');
    expect(changeCount(state, 1, 'poison', -20).seats[1].poison).toBe(0);
  });

  it('cuenta los lanzamientos de cada comandante para el impuesto', () => {
    let state = changeCasts(freshCounter(2, 40), 0, 0, 2);
    state = changeCasts(state, 0, 1, 1);
    expect(state.seats[0].casts).toEqual([2, 1]);
    expect(changeCasts(state, 0, 0, -5).seats[0].casts).toEqual([0, 1]);
  });

  it('el monarca y la iniciativa los tiene un solo asiento', () => {
    let state = toggleHolder(freshCounter(4, 40), 'monarch', 1);
    expect(state.monarch).toBe(1);
    state = toggleHolder(state, 'monarch', 3);
    expect(state.monarch).toBe(3);
    state = toggleHolder(state, 'monarch', 3);
    expect(state.monarch).toBeUndefined();
    expect(toggleHolder(state, 'initiative', 0).initiative).toBe(0);
  });

  it('nombra los asientos, limpia el nombre y lo conserva al reiniciar', () => {
    let state = renameSeat(freshCounter(3, 40), 1, '  Ana  ');
    expect(state.seats[1].name).toBe('Ana');
    expect(renameSeat(state, 1, 'Un nombre larguísimo de verdad').seats[1].name).toHaveLength(20);
    state = renameSeat(state, 1, '   ');
    expect(state.seats[1].name).toBeUndefined();
    const restarted = freshCounter(2, 40, [
      { name: 'Ana', partner: true },
      { partner: false },
      { name: 'Carla', partner: false },
    ]);
    expect(restarted.seats.map((seat) => seat.name)).toEqual(['Ana', undefined]);
    const saved = renameSeat(freshCounter(2, 40), 0, 'Bruno');
    expect(restoreCounter(JSON.parse(JSON.stringify(saved)))?.seats[0].name).toBe('Bruno');
  });

  it('cada asiento lleva sus contadores propios, sin repetir ni bajar de 0', () => {
    let state = changeExtra(freshCounter(2, 40), 0, 'treasure', 1);
    state = changeExtra(state, 0, '  Zombis ', 1);
    state = changeExtra(state, 0, 'zombis', 2);
    state = changeExtra(state, 0, 'treasure', -5);
    expect(state.seats[0].extras).toEqual([
      { name: 'treasure', value: 0 },
      { name: 'Zombis', value: 3 },
    ]);
    expect(state.seats[1].extras).toEqual([]);
    expect(removeExtra(state, 0, 'treasure').seats[0].extras).toHaveLength(1);
    expect(changeExtra(state, 1, '   ', 1).seats[1].extras).toEqual([]);
    for (const name of 'abcdefghij') state = changeExtra(state, 1, name, 1);
    expect(state.seats[1].extras).toHaveLength(8);
  });

  it('la bendición y el día se guardan; una mesa vieja empieza sin ellos', () => {
    const state = setDaytime(toggleBlessing(freshCounter(2, 40), 1), 'night');
    const saved = changeExtra(state, 0, 'clue', 2);
    expect(restoreCounter(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    const old = restoreCounter({ players: 2, startingLife: 40, daytime: 'x', seats: [{}, {}] });
    expect(old?.daytime).toBeUndefined();
    expect(old?.seats[0]).toMatchObject({ extras: [], blessing: false });
  });

  it('lee mesas guardadas y descarta las que no entiende', () => {
    const saved = changeCount(toggleHolder(freshCounter(2, 35), 'initiative', 1), 0, 'energy', 3);
    expect(restoreCounter(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    expect(restoreCounter({ players: 7, startingLife: 40, seats: [] })).toBeUndefined();
    expect(restoreCounter({ players: 2, startingLife: 40, seats: [{}] })).toBeUndefined();
    expect(restoreCounter(null)).toBeUndefined();
    const odd = { name: 'X', image: 'javascript:alert(1)' };
    const seats = [{ commander: odd }, {}];
    expect(restoreCounter({ players: 2, startingLife: 40, seats })?.seats[0].commander).toEqual({
      name: 'X',
    });
  });

  it('un nombre largo del torneo sigue entero al volver a abrir', () => {
    const table = freshCounter(4, 40);
    table.seats[0].name = 'Maximiliano Fernández';
    expect(restoreCounter(JSON.parse(JSON.stringify(table)))?.seats[0].name).toBe(
      'Maximiliano Fernández',
    );
  });
});
