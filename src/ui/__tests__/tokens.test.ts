import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { color } from '../tokens/color';
import { type } from '../tokens/type';
import { space } from '../tokens/space';

const design = readFileSync('docs/DESIGN.md', 'utf8');

describe('design contract', () => {
  it('matches every documented colour including the light mirror', () => {
    const definition = design.match(/export const color = (\{[\s\S]*?\}) as const;/)?.[1];
    expect(definition).toBeDefined();
    const documented = JSON.parse(definition!
      .replace(/\/\/[^\n]*/g, '')
      .replace(/(\w+):/g, '"$1":')
      .replace(/'/g, '"')
      .replace(/,\s*([}\]])/g, '$1'));
    expect(color).toEqual(documented);
  });

  it('implements the documented type scale and hero size', () => {
    const scale = design.match(/Scale \(sp\): `([^`]+)`/)![1].split(' / ').map(Number);
    expect(Object.values(type.size).filter((size) => size !== 56)).toEqual(scale);
    expect(type.size.displayCountdown).toBe(Number(design.match(/displayCountdown: (\d+)/)![1]));
    expect(type.lineHeightMultiplier).toBe(Number(design.match(/lineHeight: ([\d.]+)/)![1]));
  });

  it('uses documented layout measurements', () => {
    expect(space.cardGap).toBe(Number(design.match(/Card spacing (\d+)pt/)![1]));
    expect(space.gutter).toBe(Number(design.match(/screen gutter (\d+)pt/)![1]));
    expect(space.sectionGap).toBe(Number(design.match(/section gaps (\d+)pt/)![1]));
    expect(space.minTapTarget).toBe(Number(design.match(/tappable row ≥ (\d+)pt/)![1]));
    expect(space.maxContentWidth).toBe(Number(design.match(/tablets: (\d+)pt/)![1]));
  });
});
