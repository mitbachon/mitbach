import { describe, expect, it } from 'vitest';
import { blankProject, cab, sampleProject } from '../src/model/defaults';
import { activeWalls, computeLayout, CORNER_FILLER, fitText, framePoint } from '../src/model/layout';
import { cutList, describeProject } from '../src/model/describe';
import { normalizeProject } from '../src/model/normalize';
import { decodeProject, encodeProject } from '../src/model/share';
import type { Project } from '../src/model/types';

const wallOf = (p: Project, id: string) => computeLayout(p).walls.find((w) => w.id === id)!;

describe('sample kitchen (from the hand sketch)', () => {
  const p = sampleProject();
  const L = computeLayout(p);

  it('uses walls A and B in an L', () => {
    expect(L.walls.map((w) => w.id)).toEqual(['A', 'B']);
    expect(L.walls[0].endCorner).toBe(true);
    expect(L.walls[1].startCorner).toBe(true);
  });

  it('wall A base row fits exactly: 272 cm usable after the corner', () => {
    const A = L.walls[0];
    expect(A.base.start).toBe(0);
    expect(A.base.end).toBe(335 - 60 - CORNER_FILLER);
    expect(A.base.used).toBe(272);
    expect(A.base.status).toBe('exact');
  });

  it('sink centre is 165 cm from the open end', () => {
    expect(L.walls[0].sinkCenters).toEqual([165]);
  });

  it('wall A upper row fits exactly: 297 cm', () => {
    expect(L.walls[0].upper.available).toBe(297);
    expect(L.walls[0].upper.status).toBe('exact');
  });

  it('wall B base starts after the corner and the tall column ends at the wall end', () => {
    const B = L.walls[1];
    expect(B.base.start).toBe(63);
    const col = B.base.units[2];
    expect(col.def.tall).toBe(true);
    expect(col.u0).toBe(200);
    expect(col.u1).toBe(260);
    expect(B.base.status).toBe('exact');
  });

  it('wall B uppers skip the tall column and fit exactly', () => {
    const B = L.walls[1];
    expect(B.upper.start).toBe(38);
    expect(B.upper.available).toBe(162);
    expect(B.upper.units.map((u) => [u.u0, u.u1])).toEqual([[38, 80], [80, 200]]);
    expect(B.upper.status).toBe('exact');
  });

  it('short upper cabinets hang from 191 to 236', () => {
    const u = L.walls[0].upper.units[1];
    expect([u.h0, u.h1]).toEqual([191, 236]);
    expect([L.walls[0].upper.units[0].h0, L.walls[0].upper.units[0].h1]).toEqual([146, 236]);
  });

  it('countertop on A covers the corner square and B starts at the counter depth', () => {
    expect(L.walls[0].counter[0].u1).toBe(335);
    expect(L.walls[1].counter[0].u0).toBe(62);
    // B counter stops at the tall column
    expect(L.walls[1].counter[0].u1).toBe(200);
  });

  it('has no warnings (window is past the tall column)', () => {
    expect(L.warnings).toEqual([]);
  });
});

describe('fit indicator', () => {
  it('reports free space', () => {
    const p = sampleProject();
    p.walls.A.base[1].w = 50; // was 65
    const A = wallOf(p, 'A');
    expect(A.base.free).toBe(15);
    expect(fitText(A.base).text).toBe('נשארו 15 ס״מ');
  });

  it('reports overflow', () => {
    const p = sampleProject();
    p.walls.A.base[0].w = 70; // +10
    const A = wallOf(p, 'A');
    expect(A.base.status).toBe('over');
    expect(fitText(A.base)).toEqual({ cls: 'bad', text: 'חורג ב־10 ס״מ' });
    expect(computeLayout(p).warnings[0]).toContain('חורג');
  });

  it('fills small gaps at a corner automatically', () => {
    const p = sampleProject();
    p.walls.A.base[3].w = 61; // 6 cm short of the corner
    const A = wallOf(p, 'A');
    expect(A.base.status).toBe('filled');
    expect(A.base.fillers).toEqual([{ u0: 266, u1: 272 }]);
  });

  it('closes a small gap at the corner when the corner is at the start', () => {
    const p = sampleProject();
    p.walls.B.base[0].w = 64.5; // 4 cm short
    const B = wallOf(p, 'B');
    expect(B.base.status).toBe('filled');
    expect(B.base.fillers[0]).toEqual({ u0: 63, u1: 67 });
    expect(B.base.units[2].u1).toBe(260); // column still at the end
  });

  it('upper cabinet that runs into a tall unit overflows', () => {
    const p = sampleProject();
    p.walls.B.upper[1].w = 130;
    const B = wallOf(p, 'B');
    expect(B.upper.status).toBe('over');
    expect(B.upper.free).toBe(-10);
  });

  it('upper gap next to a tall unit gets a filler', () => {
    const p = sampleProject();
    p.walls.B.upper[1].w = 115;
    const B = wallOf(p, 'B');
    expect(B.upper.status).toBe('filled');
    expect(B.upper.fillers).toEqual([{ u0: 195, u1: 200 }]);
  });

  it('big gaps stay free and are not filled', () => {
    const p = sampleProject();
    p.walls.A.base.pop();
    const A = wallOf(p, 'A');
    expect(A.base.status).toBe('free');
    expect(A.base.fillers).toEqual([]);
  });
});

describe('shapes and corners', () => {
  it('U shape has two corners on the back wall', () => {
    const p = blankProject('U');
    const L = computeLayout(p);
    expect(L.walls.map((w) => w.id)).toEqual(['C', 'A', 'B']);
    const A = L.walls[1];
    expect(A.startCorner && A.endCorner).toBe(true);
    expect(A.base.start).toBe(63);
    expect(A.base.end).toBe(p.walls.A.length - 63);
  });

  it('one-wall and parallel kitchens have no corners', () => {
    for (const s of ['one', 'parallel'] as const) {
      for (const w of computeLayout(blankProject(s)).walls) expect(w.startCorner || w.endCorner).toBe(false);
    }
  });

  it('parallel wall B faces wall A', () => {
    const p = blankProject('parallel');
    const B = activeWalls(p).find((w) => w.id === 'B')!;
    expect(B.frame.ny).toBe(-1);
    expect(framePoint(B.frame, 0, 0)[1]).toBe(p.room.galley);
  });

  it('island sits in front of wall A with the passage gap, no upper row', () => {
    const p = blankProject('L', true);
    const I = computeLayout(p).walls.find((w) => w.id === 'I')!;
    expect(I.island).toBe(true);
    const frontY = framePoint(I.frame, 0, p.dims.baseDepth)[1];
    expect(frontY).toBe(p.dims.baseDepth + p.room.island.gap);
    expect(I.upper.units).toEqual([]);
    expect(I.counter[0].d0).toBe(-p.room.island.overhang);
  });

  it('corner reserve follows the depth settings', () => {
    const p = sampleProject();
    p.dims.baseDepth = 65;
    expect(wallOf(p, 'B').base.start).toBe(68);
    expect(wallOf(p, 'A').base.end).toBe(335 - 68);
  });

  it('starter layouts for every shape fit their walls', () => {
    for (const s of ['one', 'L', 'U', 'parallel'] as const) {
      const L = computeLayout(blankProject(s));
      for (const w of L.walls) {
        expect(w.base.status, `${s} ${w.id} base`).not.toBe('over');
        expect(w.upper.status, `${s} ${w.id} upper`).not.toBe('over');
      }
    }
  });
});

describe('warnings', () => {
  it('upper cabinet in front of a window', () => {
    const p = sampleProject();
    p.walls.A.openings.push({ id: 'w1', kind: 'window', offset: 10, width: 80, sill: 110, height: 100 });
    expect(computeLayout(p).warnings.some((w) => w.includes('מסתיר חלון'))).toBe(true);
  });

  it('cabinet blocking a door', () => {
    const p = sampleProject();
    p.walls.A.openings.push({ id: 'd1', kind: 'door', offset: 0, width: 90, sill: 0, height: 210 });
    expect(computeLayout(p).warnings.some((w) => w.includes('חוסם דלת'))).toBe(true);
  });
});

describe('text, cut list, persistence', () => {
  it('description mentions every wall and the sink centre', () => {
    const t = describeProject(sampleProject());
    expect(t).toContain('קיר A – אורך 335');
    expect(t).toContain('קיר B – אורך 260');
    expect(t).toContain('מרכז הכיור: 165');
    expect(t).toContain('סערה');
  });

  it('cut list groups identical cabinets', () => {
    const p = sampleProject();
    p.walls.A.base = [cab('doors2', 60), cab('doors2', 60), cab('sink', 80), cab('drawers3', 72)];
    const rows = cutList(p);
    const d = rows.find((r) => r.wall === 'קיר A' && r.type === '2 דלתות' && r.w === 60)!;
    expect(d.qty).toBe(2);
    expect(d.h).toBe(78);
    const tall = rows.find((r) => r.row === 'גבוה')!;
    expect(tall.h).toBe(226);
  });

  it('share link round-trips', () => {
    const p = sampleProject();
    const back = decodeProject(encodeProject(p))!;
    expect(back.walls.A.base.map((c) => [c.type, c.w])).toEqual(p.walls.A.base.map((c) => [c.type, c.w]));
    expect(back.finish).toEqual(p.finish);
    expect(computeLayout(back).walls[1].upper.status).toBe('exact');
    expect(encodeProject(p).length).toBeLessThan(1500);
  });

  it('normalize repairs junk input', () => {
    const p = normalizeProject({ room: { shape: 'X' }, walls: { A: { length: 'abc', base: [{ type: 'nope' }, { type: 'sink', w: 9999 }, { type: 'up_doors2' }] } }, finish: { front: 'red' } });
    expect(p.room.shape).toBe('L');
    expect(p.walls.A.length).toBe(300);
    expect(p.walls.A.base).toHaveLength(1);
    expect(p.walls.A.base[0].w).toBe(400);
    expect(p.finish.front).toBe('#58626A');
    expect(normalizeProject(null).walls.B.base).toEqual([]);
  });
});

describe('auto-fit a row', () => {
  it('spreads an overflow over regular cabinets and keeps appliances', async () => {
    const { autoFitWidths } = await import('../src/model/layout');
    const p = sampleProject();
    p.walls.A.base.splice(1, 0, cab('dishwasher', 60)); // +60 → overflow
    const A = computeLayout(p).walls[0];
    expect(A.base.status).toBe('over');
    const widths = autoFitWidths(A.base)!;
    expect(widths.has(p.walls.A.base[1].id)).toBe(false); // dishwasher untouched
    for (const c of p.walls.A.base) { const w = widths.get(c.id); if (w !== undefined) c.w = w; }
    expect(computeLayout(p).walls[0].base.status).toBe('exact');
  });

  it('fills free space', async () => {
    const { autoFitWidths } = await import('../src/model/layout');
    const p = sampleProject();
    p.walls.A.base.pop();
    const widths = autoFitWidths(computeLayout(p).walls[0].base)!;
    for (const c of p.walls.A.base) { const w = widths.get(c.id); if (w !== undefined) c.w = w; }
    expect(computeLayout(p).walls[0].base.status).toBe('exact');
  });
});

describe('islands: two of them, moved and turned', () => {
  it('second island appears as wall J', () => {
    const p = blankProject('L', true);
    p.room.island2.enabled = true;
    expect(computeLayout(p).walls.map((w) => w.id)).toEqual(['A', 'B', 'I', 'J']);
  });

  it('turning keeps the island centred and turns its front', async () => {
    const { islandFrame } = await import('../src/model/layout');
    const p = blankProject('L', true);
    const centre = (f: ReturnType<typeof islandFrame>) => framePoint(f, p.walls.I.length / 2, p.dims.baseDepth / 2).map((v) => Math.round(v));
    const f0 = islandFrame(p, 'I');
    p.room.island.angle = 90;
    const f90 = islandFrame(p, 'I');
    expect(centre(f90)).toEqual(centre(f0));
    expect([Math.round(f90.nx) + 0, Math.round(f90.ny) + 0]).toEqual([1, 0]);
    p.room.island.offset = 50; p.room.island.gap += 20;
    const c = centre(islandFrame(p, 'I'));
    expect(c).toEqual([centre(f0)[0] + 50, centre(f0)[1] + 20]);
  });
});

describe('corner pieces only where both walls have cabinets', () => {
  it('a lone wall runs to the corner: no grey corner box, no reserved space', async () => {
    const { emptyProject, cab } = await import('../src/model/defaults');
    const p = emptyProject('L');
    p.walls.A.base = [cab('doors2', 60)];
    p.walls.A.upper = [cab('up_doors2', 80)];
    const A = computeLayout(p).walls[0];
    expect(A.cornerBase.end).toBe(false);
    expect(A.cornerUpper.end).toBe(false);
    expect(A.base.end).toBe(p.walls.A.length);
  });

  it('the corner appears once the other wall gets a cabinet in that row', async () => {
    const { emptyProject, cab } = await import('../src/model/defaults');
    const p = emptyProject('L');
    p.walls.A.base = [cab('doors2', 60)];
    p.walls.B.base = [cab('drawers3', 60)];
    const L = computeLayout(p);
    expect(L.walls[0].cornerBase.end).toBe(true);
    expect(L.walls[1].cornerBase.start).toBe(true);
    expect(L.walls[0].cornerUpper.end).toBe(false); // no uppers on B: none in the corner up there
  });
});

describe('each wall and island has its own counter height and depth', () => {
  it('a higher island leaves the walls as they are', async () => {
    const { sampleProject } = await import('../src/model/defaults');
    const { computeLayout, wallDims } = await import('../src/model/layout');
    const p = sampleProject();
    p.room.island.enabled = true;
    p.walls.I.counterTop = 105;
    p.walls.I.baseDepth = 70;
    const l = computeLayout(p);
    const isl = l.walls.find((w) => w.id === 'I')!;
    const a = l.walls.find((w) => w.id === 'A')!;
    expect(wallDims(p, 'I').counterTop).toBe(105);
    expect(wallDims(p, 'A').counterTop).toBe(p.dims.counterTop);
    expect(isl.base.units[0].h1).toBe(105 - p.dims.counterThick);
    expect(a.base.units[0].h1).toBe(p.dims.counterTop - p.dims.counterThick);
    expect(isl.counter[0].d1).toBeGreaterThan(70);
  });
  it('a deeper wall B moves the corner on wall A to its depth', async () => {
    const { sampleProject } = await import('../src/model/defaults');
    const { computeLayout } = await import('../src/model/layout');
    const p = sampleProject();
    const before = computeLayout(p).walls.find((w) => w.id === 'A')!.base.end;
    p.walls.B.baseDepth = p.dims.baseDepth + 10;
    const after = computeLayout(p).walls.find((w) => w.id === 'A')!.base.end;
    expect(before - after).toBeCloseTo(10, 5);
  });
});
