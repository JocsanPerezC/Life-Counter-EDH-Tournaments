/** Dados de verdad: la forma de cada uno, sus números y cómo queda girado al caer. Sin pantalla. */

export type Vector = [number, number, number];
/** Filas: derecha, arriba y hacia quien mira. */
export type Matrix = [Vector, Vector, Vector];
export interface Face {
  value: number;
  /** Esquinas en orden alrededor de la cara. */
  corners: Vector[];
  center: Vector;
  normal: Vector;
  /** Hacia dónde queda la parte de arriba del número. */
  up: Vector;
  /** Distancia del centro al lado más cercano: lo que cabe un número. */
  room: number;
}

export const DICE = [4, 6, 8, 10, 12, 20] as const;

const add = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vector, by: number): Vector => [a[0] * by, a[1] * by, a[2] * by];
const subtract = (a: Vector, b: Vector) => add(a, scale(b, -1));
export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vector) => scale(a, 1 / Math.hypot(...a));
const average = (points: Vector[]) => scale(points.reduce(add), 1 / points.length);

const PHI = (1 + Math.sqrt(5)) / 2;
const signs = [-1, 1];
const cube = signs.flatMap((x) => signs.flatMap((y) => signs.map((z): Vector => [x, y, z])));
/** Las tres rotaciones de ejes de (0, ±a, ±b). */
const rectangles = (a: number, b: number) =>
  signs.flatMap((s) =>
    signs.flatMap((r): Vector[] => [
      [0, s * a, r * b],
      [s * a, r * b, 0],
      [r * b, 0, s * a],
    ]),
  );
// Altura que deja planas las diez caras del D10.
const tilt = (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5));
const POINTS: Record<number, Vector[]> = {
  4: [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ],
  6: cube,
  8: [0, 1, 2].flatMap((axis) =>
    signs.map((s) => [0, 1, 2].map((other) => (other === axis ? s : 0)) as Vector),
  ),
  10: [
    [0, 0, 1],
    [0, 0, -1],
    ...Array.from({ length: 10 }, (_, step): Vector => {
      const angle = (step * Math.PI) / 5;
      return [Math.cos(angle), Math.sin(angle), step % 2 ? -tilt : tilt];
    }),
  ],
  12: [...cube, ...rectangles(1 / PHI, PHI)],
  20: rectangles(1, PHI),
};

/** Las caras son los planos que dejan todos los puntos del mismo lado. */
function buildFaces(sides: number): Face[] {
  // Todos caben en una esfera de radio 1, sin deformar el D10, que no tiene las puntas parejas.
  const radius = Math.max(...POINTS[sides].map((point) => Math.hypot(...point)));
  const points = POINTS[sides].map((point) => scale(point, 1 / radius));
  const planes: { normal: Vector; corners: Vector[] }[] = [];
  for (let a = 0; a < points.length; a++)
    for (let b = a + 1; b < points.length; b++)
      for (let c = b + 1; c < points.length; c++) {
        const across = cross(subtract(points[b], points[a]), subtract(points[c], points[a]));
        let normal = unit(across);
        if (dot(normal, points[a]) < 0) normal = scale(normal, -1);
        const height = dot(normal, points[a]);
        if (points.some((point) => dot(normal, point) > height + 1e-6)) continue;
        if (planes.some((plane) => dot(plane.normal, normal) > 1 - 1e-6)) continue;
        const corners = points.filter((point) => dot(normal, point) > height - 1e-6);
        planes.push({ normal, corners });
      }
  // Caras opuestas suman siempre lo mismo, como en los dados reales.
  const values = new Map<number, number>();
  let next = 1;
  planes.forEach((plane, index) => {
    if (values.has(index)) return;
    values.set(index, next);
    const opposite = planes.findIndex((other) => dot(other.normal, plane.normal) < -1 + 1e-6);
    if (opposite >= 0) values.set(opposite, sides + 1 - next);
    next += 1;
  });
  return planes.map(({ normal, corners }, index) => {
    const center = average(corners);
    const first = unit(subtract(corners[0], center));
    const side = cross(normal, first);
    const angle = (point: Vector) => {
      const from = subtract(point, center);
      return Math.atan2(dot(from, side), dot(from, first));
    };
    const ordered = [...corners].sort((a, b) => angle(a) - angle(b));
    const middles = ordered.map((corner, at) =>
      average([corner, ordered[(at + 1) % ordered.length]]),
    );
    // En el cubo el número va derecho hacia un lado; en las demás formas, hacia la punta más lejana.
    const reach = (point: Vector) => Math.hypot(...subtract(point, center));
    const top =
      sides === 6 ? middles[0] : ordered.reduce((a, b) => (reach(b) > reach(a) + 1e-6 ? b : a));
    return {
      value: values.get(index)!,
      corners: ordered,
      center,
      normal,
      up: unit(subtract(top, center)),
      room: Math.min(
        ...ordered.map((corner, at) => {
          const edge = unit(subtract(ordered[(at + 1) % ordered.length], corner));
          return Math.hypot(...cross(subtract(center, corner), edge));
        }),
      ),
    };
  });
}

const cache = new Map<number, Face[]>();
export function dieFaces(sides: number): Face[] {
  const known = cache.get(sides) ?? buildFaces(sides);
  cache.set(sides, known);
  return known;
}

export const apply = (matrix: Matrix, point: Vector): Vector => [
  dot(matrix[0], point),
  dot(matrix[1], point),
  dot(matrix[2], point),
];
const multiply = (a: Matrix, b: Matrix): Matrix => {
  const columns = [0, 1, 2].map((column) => b.map((row) => row[column]) as Vector);
  return a.map((row) => columns.map((column) => dot(row, column))) as Matrix;
};
/** Giro alrededor de un eje, en radianes. */
export function spin(axis: Vector, angle: number): Matrix {
  const [x, y, z] = unit(axis);
  const [c, s, k] = [Math.cos(angle), Math.sin(angle), 1 - Math.cos(angle)];
  return [
    [c + x * x * k, x * y * k - z * s, x * z * k + y * s],
    [y * x * k + z * s, c + y * y * k, y * z * k - x * s],
    [z * x * k - y * s, z * y * k + x * s, c + z * z * k],
  ];
}

/**
 * Posición del dado: con `left` en 0 muestra `value` de frente y derecho, un poco ladeado para que se
 * le vea el volumen; con `left` en 1 le faltan todas las vueltas.
 */
export function diePose(sides: number, value: number, left: number): Matrix {
  const { normal, up } = dieFaces(sides).find((face) => face.value === value)!;
  const landed: Matrix = [cross(up, normal), up, normal];
  const lean = multiply(spin([1, 0, 0], 0.3), spin([0, 1, 0], -0.24));
  const roll = spin([0.8, 0.5 + (value % 3) * 0.25, 0.3], left * Math.PI * 7);
  return multiply(roll, multiply(lean, landed));
}
