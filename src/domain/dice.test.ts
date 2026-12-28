import { describe, expect, it } from 'vitest';
import { DICE, apply, dieFaces, diePose, dot } from '@/domain/dice';

describe('dados', () => {
  it.each(DICE)('el D%i tiene sus caras, cada número una vez y caras planas', (sides) => {
    const faces = dieFaces(sides);
    expect(faces.map((face) => face.value).sort((a, b) => a - b)).toEqual(
      Array.from({ length: sides }, (_, index) => index + 1),
    );
    const corners = { 4: 3, 6: 4, 8: 3, 10: 4, 12: 5, 20: 3 }[sides];
    for (const face of faces) {
      expect(face.corners).toHaveLength(corners);
      for (const corner of face.corners)
        expect(dot(corner, face.normal)).toBeCloseTo(dot(face.center, face.normal), 6);
    }
  });

  it('las caras opuestas suman lo mismo', () => {
    for (const sides of [6, 8, 10, 12, 20])
      for (const face of dieFaces(sides)) {
        const opposite = dieFaces(sides).find((other) => dot(other.normal, face.normal) < -0.999);
        expect(face.value + opposite!.value).toBe(sides + 1);
      }
  });

  it.each(DICE)('el D%i siempre cae con su número de frente y derecho', (sides) => {
    for (let value = 1; value <= sides; value++) {
      const pose = diePose(sides, value, 0);
      const front = dieFaces(sides).reduce((a, b) =>
        apply(pose, b.normal)[2] > apply(pose, a.normal)[2] ? b : a,
      );
      expect(front.value).toBe(value);
      expect(apply(pose, front.up)[1]).toBeGreaterThan(0.9);
    }
  });
});
