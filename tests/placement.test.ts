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

describe('+ slots on a wall', () => {
  it('an empty wall is one big slot; a full one has none', async () => {
    const { freeSlots } = await import('../src/model/placement');
    const { emptyProject } = await import('../src/model/defaults');
    const e = emptyProject('L');
    const r = computeLayout(e).walls[0].base;
    expect(freeSlots(r)).toEqual([{ u0: r.start, u1: r.end }]);
    expect(freeSlots(baseRow(sampleProject(), 'A'))).toEqual([]);
  });

  it('inserting fills the gap exactly when the slot is narrower than usual', async () => {
    const { freeSlots, insertIntoSlot } = await import('../src/model/placement');
    const { cab } = await import('../src/model/defaults');
    const p = sampleProject();
    p.walls.A.base.splice(1, 1); // remove the 65cm cabinet → a 65cm hole after 60? (rows close up) 
    const row = baseRow(p, 'A');
    const slot = freeSlots(row).at(-1)!;
    const q = insertIntoSlot(p, 'A', 'base', cab('drawers3'), slot);
    const r2 = baseRow(q, 'A');
    expect(['exact', 'filled']).toContain(r2.status); // 60cm standard cabinet + 5cm filler
    expect(q.walls.A.base.at(-1)!.type).toBe('drawers3');
  });

  it('upper slots skip tall units', async () => {
    const { freeSlots } = await import('../src/model/placement');
    const p = sampleProject();
    p.walls.B.upper = [];
    const B = computeLayout(p).walls[1];
    expect(freeSlots(B.upper)).toEqual([{ u0: 0, u1: 200 }]); // no uppers on B → no corner reserved up there
  });
});
