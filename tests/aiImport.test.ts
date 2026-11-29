import { describe, expect, it } from 'vitest';
import { buildPrompt, parseAiReply } from '../src/model/aiImport';
import { computeLayout } from '../src/model/layout';
import { encodeProject } from '../src/model/share';
import { sampleProject } from '../src/model/defaults';

const reply = `בטח! הנה המטבח:

\`\`\`json
{
  "name": "מטבח מהשרטוט",
  "shape": "L",
  "island": false,
  "ceiling": 265,
  "walls": {
    "A": { "length": 335, "base": [["drawers3", 60], ["doors2", 65], ["sink", 80], ["doors2", 67]], "upper": [["up_doors2", 125], ["up_short_open", 80], ["up_doors2", 92]], "openings": [] },
    "B": { "length": 260, "base": [["drawers3", 68.5], ["gas_drawers", 68.5], ["oven_col", 60]], "upper": [["up_door1", 42], ["up_short_open", 120]], "openings": [{ "kind": "window", "offset": 300, "width": 120, "sill": 95, "height": 130 }] },
  }
}
\`\`\`
הנחתי שגובה המשטח 91.`;

describe('kitchen from a photo (Claude answer import)', () => {
  it('prompt explains the format, the corner rule and every cabinet type', () => {
    const p = buildPrompt('sketch');
    expect(p).toContain('```json');
    expect(p).toContain('63cm');
    for (const t of ['drawers3', 'oven_col', 'up_short_hood', 'fridge']) expect(p).toContain(t);
    expect(buildPrompt('room')).toContain('doors are ~90cm');
  });

  it('parses a code block (even with a trailing comma) into a fitting project', () => {
    const r = parseAiReply(reply);
    if ('error' in r) throw new Error(r.error);
    expect(r.project.name).toBe('מטבח מהשרטוט');
    expect(r.project.room.ceiling).toBe(265);
    const L = computeLayout(r.project);
    expect(L.walls.map((w) => [w.id, w.base.status, w.upper.status])).toEqual([['A', 'exact', 'exact'], ['B', 'exact', 'exact']]);
    expect(r.project.walls.B.openings).toHaveLength(1);
  });

  it('skips unknown types and moves misplaced ones to the right row', () => {
    const r = parseAiReply('{"shape":"one","walls":{"A":{"length":300,"base":[["wine_rack",30],["up_doors2",80],["sink",80]]}}}');
    if ('error' in r) throw new Error(r.error);
    expect(r.project.walls.A.base.map((c) => c.type)).toEqual(['sink']);
    expect(r.project.walls.A.upper.map((c) => c.type)).toEqual(['up_doors2']);
    expect(r.notes.some((n) => n.includes('wine_rack'))).toBe(true);
  });

  it('accepts a share link too', () => {
    const r = parseAiReply('תסתכל: https://x.github.io/k/#p=' + encodeProject(sampleProject()));
    if ('error' in r) throw new Error(r.error);
    expect(r.project.walls.A.base).toHaveLength(4);
  });

  it('explains when there is no JSON', () => {
    const r = parseAiReply('אין לי מושג');
    expect('error' in r && r.error).toContain('JSON');
  });
});
