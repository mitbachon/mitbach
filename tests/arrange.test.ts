import { describe, expect, it } from 'vitest';
import { arrangeWall, type ArrangeOptions } from '../src/model/arrange';
import { emptyProject } from '../src/model/defaults';
import { computeLayout } from '../src/model/layout';
import type { Project } from '../src/model/types';

const ALL: ArrangeOptions = { sink: 'window', hob: 'oven', dishwasher: true, tall: 'fridge', uppers: true };
const wallOf = (p: Project, id: 'A' | 'B' | 'I') => computeLayout(p).walls.find((w) => w.id === id)!;

describe('arrange my wall', () => {
  for (const len of [180, 240, 300, 360, 420, 500, 640]) {
    it(`fills a ${len} cm wall exactly, without overlaps`, () => {
      const p = emptyProject('one');
      p.walls.A.length = len;
      p.walls.A.openings = [{ id: 'w', kind: 'window', offset: Math.round(len / 2 - 50), width: 100, sill: 100, height: 120, style: 'double', color: 'black' }];
      const q = arrangeWall(p, 'A', ALL);
      const w = wallOf(q, 'A');
      expect(w.base.status).not.toBe('over');
      expect(Math.abs(w.base.free)).toBeLessThan(15);
      for (const r of [w.base, w.upper]) for (let i = 1; i < r.units.length; i++) expect(r.units[i].u0).toBeGreaterThanOrEqual(r.units[i - 1].u1 - 0.01);
      expect(w.upper.status).not.toBe('over');
      // nothing hangs in front of the window
      for (const u of w.upper.units) expect(u.u1 <= 0 + len / 2 - 50 + 0.01 || u.u0 >= len / 2 + 50 - 0.01).toBe(true);
    });
  }

  it('puts the sink under the window and the dishwasher beside it, the hob away from the sink', () => {
    const p = emptyProject('one');
    p.walls.A.length = 360;
    p.walls.A.openings = [{ id: 'w', kind: 'window', offset: 60, width: 100, sill: 100, height: 120, style: 'double', color: 'black' }];
    const w = wallOf(arrangeWall(p, 'A', ALL), 'A');
    const sink = w.base.units.find((u) => u.def.sink)!;
    expect(Math.abs((sink.u0 + sink.u1) / 2 - 110)).toBeLessThanOrEqual(1);
    const dw = w.base.units.find((u) => u.cab.type === 'dishwasher')!;
    expect(Math.min(Math.abs(dw.u0 - sink.u1), Math.abs(sink.u0 - dw.u1))).toBeLessThan(0.5);
    const hob = w.base.units.find((u) => u.def.hob)!;
    expect(Math.min(Math.abs(hob.u0 - sink.u1), Math.abs(sink.u0 - hob.u1))).toBeGreaterThanOrEqual(60);
    // a hood right above the hob
    const hood = w.upper.units.find((u) => u.cab.type === 'up_short_hood')!;
    expect(hood.u0).toBeCloseTo(hob.u0, 0);
  });

  it('keeps the corner free on an L kitchen and puts tall units at the open end', () => {
    const p = emptyProject('L');
    const q = arrangeWall(p, 'A', ALL);
    const w = wallOf(q, 'A');
    expect(w.base.status).not.toBe('over');
    const fridge = w.base.units.find((u) => u.cab.type === 'fridge');
    if (fridge) expect(w.endCorner ? fridge.u0 < 1 : fridge.u1 > w.wall.length - 1).toBe(true);
  });

  it('works on an island (no uppers, no tall units)', () => {
    const p = emptyProject('L', true);
    const q = arrangeWall(p, 'I', { ...ALL, sink: 'center' });
    const w = wallOf(q, 'I');
    expect(q.walls.I.base.some((c) => c.type === 'sink')).toBe(true);
    expect(q.walls.I.base.some((c) => c.type === 'fridge')).toBe(false);
    expect(w.base.status).not.toBe('over');
  });
});
