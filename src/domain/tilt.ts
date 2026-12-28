/** Desde qué inclinación (seno del ángulo) se nota hacia quién está el teléfono: unos 17 grados. */
const TILTED = 0.3;

/**
 * Cuánto girar algo para que quede derecho para quien tiene el teléfono inclinado hacia sí: 0, 90,
 * 180 o 270 grados. Acostado en la mesa no se puede saber y no devuelve nada. Recibe los ángulos de
 * `deviceorientation`.
 */
export function facingRotation(beta: number, gamma: number): number | undefined {
  const [front, side] = [beta, gamma].map((degrees) => (degrees * Math.PI) / 180);
  // Hacia dónde queda «arriba» en el mundo, visto desde la pantalla.
  const x = -Math.cos(front) * Math.sin(side);
  const y = Math.sin(front);
  if (Math.hypot(x, y) < TILTED) return undefined;
  const quarters = Math.round(Math.atan2(x, y) / (Math.PI / 2));
  return ((quarters + 4) % 4) * 90;
}
