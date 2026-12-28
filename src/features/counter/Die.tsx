import { useEffect, useRef } from 'react';
import type { PlanarRoll } from '@/domain/modes';
import { PLANAR_PATHS } from '@/features/modes/planarPaths';
import { apply, cross, dieFaces, diePose, dot, scale, type Vector } from '@/domain/dice';

const SIZE = 168;
const RADIUS = 62;
/** Distancia del ojo al dado: más cerca, más perspectiva. */
const EYE = 5;
const LIGHT: Vector = [-0.35, 0.65, 0.68];
const BLUE = [61, 90, 251];
const GOLD = [245, 200, 76];

/** Qué símbolo lleva cada cara, en los dados que no tienen números. */
type SymbolOf = (face: number) => PlanarRoll;

/** Dibuja el dado; `left` va de 1 (recién lanzado) a 0 (ya cayó). */
function draw(
  context: CanvasRenderingContext2D,
  sides: number,
  value: number,
  left: number,
  symbolOf?: SymbolOf,
) {
  const pose = diePose(sides, value, left);
  // Cae dando rebotes cada vez más bajos.
  const bounce = Math.abs(Math.sin(left * Math.PI * 2.5)) * left * 34;
  const project = (point: Vector): [number, number] => {
    const depth = (RADIUS * EYE) / (EYE - point[2]);
    return [SIZE / 2 + point[0] * depth, SIZE / 2 - bounce - point[1] * depth];
  };
  context.clearRect(0, 0, SIZE, SIZE);
  context.fillStyle = `rgb(17 17 17 / ${0.2 - bounce * 0.004})`;
  context.beginPath();
  context.ellipse(SIZE / 2, SIZE - 14, 46 - bounce * 0.5, 7, 0, 0, Math.PI * 2);
  context.fill();
  context.lineJoin = 'round';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const face of dieFaces(sides)) {
    const center = apply(pose, face.center);
    const normal = apply(pose, face.normal);
    // Un dado es convexo: basta con no dibujar las caras que miran para atrás.
    if (dot(normal, [-center[0], -center[1], EYE - center[2]]) <= 0) continue;
    const landed = left === 0 && face.value === value;
    const light = 0.62 + 0.45 * Math.max(0, dot(normal, LIGHT));
    const color = (landed ? GOLD : BLUE).map((part) => Math.min(255, part * (landed ? 1 : light)));
    context.beginPath();
    for (const corner of face.corners) context.lineTo(...project(apply(pose, corner)));
    context.closePath();
    context.fillStyle = `rgb(${color.join(' ')})`;
    context.fill();
    context.strokeStyle = '#111';
    context.lineWidth = 2.5;
    context.stroke();
    // El número se deforma con la cara: sus ejes son los de la cara ya proyectados.
    const up = apply(pose, face.up);
    const right = cross(up, normal);
    const [x, y] = project(center);
    const axis = (direction: Vector) => {
      const [a, b] = project([
        center[0] + direction[0] * 0.1,
        center[1] + direction[1] * 0.1,
        center[2] + direction[2] * 0.1,
      ]);
      return [(a - x) * 10, (b - y) * 10];
    };
    const [rightX, rightY] = axis(right);
    const [downX, downY] = axis(scale(up, -1));
    context.save();
    context.transform(rightX, rightY, downX, downY, x, y);
    // El lienzo no dibuja letras de menos de un píxel: se escriben grandes y se reducen.
    context.scale(face.room / 100, face.room / 100);
    context.font = `700 ${face.value > 9 ? 105 : 125}px "Fredoka Variable", sans-serif`;
    context.fillStyle = landed ? '#111' : '#fff';
    if (symbolOf) {
      const symbol = symbolOf(face.value);
      if (symbol !== 'blank') {
        context.scale(6, 6);
        context.translate(-12, -12);
        context.lineCap = 'round';
        context.strokeStyle = context.fillStyle;
        context.stroke(new Path2D(PLANAR_PATHS[symbol]));
      }
    } else {
      const ambiguous = sides > 8 && (face.value === 6 || face.value === 9);
      context.fillText(ambiguous ? `${face.value}.` : String(face.value), 0, 8);
    }
    context.restore();
  }
}

/** Un dado que rueda y cae en `value`, que ya estaba decidido. */
export function Die({
  sides,
  value,
  duration,
  symbolOf,
  onLand,
}: {
  sides: number;
  value: number;
  /** En milisegundos; 0 lo muestra ya en el resultado. */
  duration: number;
  symbolOf?: SymbolOf;
  onLand: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const land = useRef(onLand);
  useEffect(() => {
    land.current = onLand;
  });
  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    if (context && canvas.current) {
      canvas.current.width = SIZE * ratio;
      canvas.current.height = SIZE * ratio;
      context.scale(ratio, ratio);
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const done = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      if (context) draw(context, sides, value, (1 - done) ** 2.6, symbolOf);
      if (done < 1) frame = requestAnimationFrame(step);
      else land.current();
    };
    step(start);
    return () => cancelAnimationFrame(frame);
  }, [sides, value, duration, symbolOf]);
  return <canvas ref={canvas} className="die" aria-hidden="true" />;
}
