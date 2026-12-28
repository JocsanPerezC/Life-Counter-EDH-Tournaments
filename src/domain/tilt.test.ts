import { describe, expect, it } from 'vitest';
import { facingRotation } from '@/domain/tilt';

describe('inclinación del teléfono', () => {
  it('acostado en la mesa no adivina', () => {
    expect(facingRotation(0, 0)).toBeUndefined();
    expect(facingRotation(8, -9)).toBeUndefined();
  });
  it('lo pone derecho para quien lo inclina hacia sí', () => {
    // Borde de abajo hacia la persona, y borde de arriba (enfrente).
    expect(facingRotation(45, 0)).toBe(0);
    expect(facingRotation(-45, 0)).toBe(180);
    // Baja el lado derecho: esa persona está a la derecha, y su «arriba» es la izquierda.
    expect(facingRotation(0, 45)).toBe(270);
    expect(facingRotation(0, -45)).toBe(90);
    expect(facingRotation(40, 12)).toBe(0);
  });
});
