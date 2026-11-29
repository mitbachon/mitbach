import { describe, expect, it } from 'vitest';
import { sampleProject } from '../src/model/defaults';
import { computeLayout } from '../src/model/layout';
import { closeGaps, placeCabinet } from '../src/model/placement';

const baseRow = (p: ReturnType<typeof sampleProject>, w: 'A' | 'B') => computeLayout(p).walls.find((x) => x.id === w)!.base;

describe('free placement', () => {
  it('moving a cabinet leaves its place empty and the others where they were', () => {
    const p = sampleProject();
    const first = p.walls.A.base[0]; // drawers 60 at 0..60
    const q = placeCabinet(p, { wall: 'A', row: 'base', id: first.id }, 'A', 150); // centre 180: between the sink and the last cabinet
    const r = baseRow(q, 'A');
    // doors2 still starts at 60, sink at 125
    expect(r.units.find((u) => u.cab.type === 'sink')!.u0).toBe(125);
    expect(r.units.find((u) => u.cab.id === first.id)!.u0).toBe(205); // pushed to the sink's end
    expect(r.units.every((u, i, a) => i === 0 || u.u0 >= a[i - 1].u1)).toBe(true);
  });

  it('never overlaps: dropping onto a cabinet pushes the next ones along', () => {
    const p = sampleProject();
    p.walls.A.base.pop(); // free space at the end
    const sink = p.walls.A.base[2];
    const q = placeCabinet(p, { wall: 'A', row: 'base', id: sink.id }, 'A', 20);
    const r = baseRow(q, 'A');
    expect(r.units.map((u) => u.cab.type)).toEqual(['drawers3', 'sink', 'doors2']);
    for (let i = 1; i < r.units.length; i++) expect(r.units[i].u0).toBeGreaterThanOrEqual(r.units[i - 1].u1);
  });

  it('snaps to a neighbour when dropped close to it', () => {
    const p = sampleProject();
    p.walls.A.base.pop();
    const d2 = p.walls.A.base[1];
    const q = placeCabinet(p, { wall: 'A', row: 'base', id: d2.id }, 'A', 223); // 3cm after the sink end (205+... )
    const r = baseRow(q, 'A');
    const u = r.units.find((x) => x.cab.id === d2.id)!;
    const prev = r.units[r.units.indexOf(u) - 1];
    expect(u.u0 - prev.u1 === 0 || u.u0 - prev.u1 >= 6).toBe(true);
  });

  it('moves to another wall and counts gaps in the fit', () => {
    const p = sampleProject();
    const q = placeCabinet(p, { wall: 'A', row: 'base', id: p.walls.A.base[0].id }, 'B', 63);
    expect(q.walls.B.base[0].type).toBe('drawers3');
    expect(baseRow(q, 'B').status).toBe('over');
    expect(baseRow(q, 'A').free).toBe(0); // the gap it left still counts as used space...
    const closed = closeGaps(q, 'A', 'base');
    expect(baseRow(closed, 'A').free).toBe(60); // ...until the gaps are closed
  });
});
