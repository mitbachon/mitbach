/**
 * "Kitchen from a photo": the app prepares exact instructions for Claude (the user's own
 * subscription, no API key), the user attaches a sketch or a room photo there, and pastes
 * Claude's JSON answer back. This module builds that prompt and turns the answer into a Project.
 */
import { CAB_LIST, CATALOG, isCabType } from './catalog';
import { sampleProject } from './defaults';
import { normalizeProject } from './normalize';
import { decodeProject } from './share';
import type { Project, Shape, WallId } from './types';

export type ImportMode = 'sketch' | 'room';

const TYPE_LINES = CAB_LIST.map((d) => `${d.id} = ${d.name} (${d.group === 'upper' ? 'upper' : d.group === 'tall' ? 'tall, goes in "base"' : 'base'}, typical ${d.defW}cm)`).join('\n');

export function buildPrompt(mode: ImportMode): string {
  const task = mode === 'sketch'
    ? `The attached image is a hand sketch (or plan) of a kitchen. Read every dimension written on it and reproduce the layout as exactly as possible.`
    : `The attached image is a photo of an empty room (or an existing kitchen) where a new kitchen will be installed. Estimate the wall lengths and ceiling height from visual references (doors are ~90cm wide and ~210cm tall, outlets ~30cm or ~110cm high, floor tiles are usually 60cm or 80cm). Mark windows and doors. Then propose a practical, good-looking kitchen for this room.`;
  return `You are helping me use a free kitchen-planner website. ${task}

Reply with ONE json code block in exactly this format, then 2–4 short lines in Hebrew explaining what you assumed and which numbers I should measure.

\`\`\`json
{
  "name": "המטבח שלי",
  "shape": "L",
  "island": false,
  "ceiling": 260,
  "counterTop": 91,
  "upperBottom": 146,
  "upperTop": 236,
  "front": "#58626A",
  "walls": {
    "A": { "length": 335, "base": [["drawers3", 60], ["doors2", 65], ["sink", 80], ["doors2", 67]], "upper": [["up_doors2", 125], ["up_short_open", 80], ["up_doors2", 92]], "openings": [] },
    "B": { "length": 260, "base": [["drawers3", 68.5], ["gas_drawers", 68.5], ["oven_col", 60]], "upper": [["up_door1", 42], ["up_short_open", 120]], "openings": [{ "kind": "window", "offset": 300, "width": 120, "sill": 95, "height": 130 }] }
  }
}
\`\`\`

Rules (all sizes in cm):
- shape: "one" (wall A only), "L" (A + B), "U" (C + A + B), "parallel" (A and B facing each other). "island": true adds an island ("I": base cabinets only).
- Wall A is the main/back wall. Every list goes LEFT TO RIGHT as you stand facing that wall.
- L: the corner is at the RIGHT end of A; B starts at that corner (its left end) and runs into the room. U: C ends at the LEFT end of A; B starts at A's right end.
- At each corner both walls lose 63cm for base cabinets and 38cm for upper cabinets (corner box + 3cm filler). So base widths on A in an L must add up to A.length − 63, on B to B.length − 63 (U: A loses 63 at both ends). Uppers: length − 38 per corner. Tall cabinets (oven_col, pantry, fridge) sit in "base" and the upper row skips over them.
- Make each row add up exactly when you can; gaps of up to 10cm next to a corner are filled automatically.
- openings: kind "window" or "door"; offset = distance from the wall's left end; doors have sill 0.
- Use only these cabinet types:
${TYPE_LINES}`;
}

/** Find the JSON object in Claude's answer (code block or bare), or a share link. */
export function parseAiReply(text: string): { project: Project; notes: string[] } | { error: string } {
  const t = text.trim();
  if (!t) return { error: 'לא הודבק טקסט' };
  const link = /#p=([A-Za-z0-9+\-$_]+)/.exec(t);
  if (link) {
    const p = decodeProject(link[1]);
    return p ? { project: p, notes: [] } : { error: 'הקישור לא תקין' };
  }
  const block = /```(?:json)?\s*([\s\S]*?)```/i.exec(t)?.[1] ?? t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
  let data: unknown;
  try {
    data = JSON.parse(block.replace(/,\s*([}\]])/g, '$1'));
  } catch {
    return { error: 'לא מצאתי בתשובה קוד JSON תקין. העתיקו את כל התשובה של Claude, כולל הקוד.' };
  }
  return fromAiJson(data);
}

type Any = Record<string, unknown>;
const isObj = (v: unknown): v is Any => !!v && typeof v === 'object' && !Array.isArray(v);

export function fromAiJson(data: unknown): { project: Project; notes: string[] } | { error: string } {
  if (!isObj(data)) return { error: 'התשובה לא במבנה הנכון' };
  // a full project (e.g. exported file) is accepted as is
  if (isObj(data.room) && isObj(data.walls) && isObj((data.walls as Any).A) && 'base' in ((data.walls as Any).A as Any) && isObj(data.dims)) {
    return { project: normalizeProject(data), notes: [] };
  }
  const notes: string[] = [];
  const base = sampleProject();
  const shape: Shape = (['one', 'L', 'U', 'parallel'] as const).includes(data.shape as Shape) ? (data.shape as Shape) : 'L';
  const wallsIn = isObj(data.walls) ? data.walls : {};
  const cabs = (v: unknown, row: 'base' | 'upper') => {
    if (!Array.isArray(v)) return [];
    const out: { type: string; w: number }[] = [];
    for (const item of v) {
      let type: unknown, w: unknown;
      if (Array.isArray(item)) [type, w] = item;
      else if (isObj(item)) { type = item.type ?? item.t; w = item.w ?? item.width; }
      if (!isCabType(type)) { notes.push(`סוג ארון לא מוכר דולג: ${String(type)}`); continue; }
      if (CATALOG[type].row !== row) { notes.push(`${CATALOG[type].name} הועבר לשורה הנכונה`); }
      out.push({ type, w: Number(w) || CATALOG[type].defW });
    }
    return out;
  };
  const walls: Any = {};
  for (const id of ['A', 'B', 'C', 'I'] as WallId[]) {
    const w = isObj(wallsIn[id]) ? (wallsIn[id] as Any) : null;
    if (!w) { walls[id] = { length: base.walls[id].length, base: [], upper: [], openings: [] }; continue; }
    const all = [...cabs(w.base, 'base'), ...cabs(w.upper, 'upper')];
    walls[id] = {
      length: Number(w.length) || base.walls[id].length,
      base: all.filter((c) => CATALOG[c.type as keyof typeof CATALOG].row === 'base'),
      upper: all.filter((c) => CATALOG[c.type as keyof typeof CATALOG].row === 'upper'),
      openings: Array.isArray(w.openings) ? w.openings : [],
    };
  }
  const needed: WallId[] = shape === 'one' ? ['A'] : shape === 'U' ? ['C', 'A', 'B'] : ['A', 'B'];
  for (const id of needed) if (!isObj(wallsIn[id])) notes.push(`חסר בתשובה קיר ${id}; נוסף קיר ריק`);
  const island = data.island === true || (isObj(data.island) && (data.island as Any).enabled !== false);
  const project = normalizeProject({
    name: typeof data.name === 'string' ? data.name : 'מטבח מתמונה',
    room: { shape, ceiling: data.ceiling, galley: data.galley, island: { ...base.room.island, ...(isObj(data.island) ? data.island : {}), enabled: island && shape !== 'parallel' } },
    walls,
    dims: { ...base.dims, counterTop: data.counterTop ?? base.dims.counterTop, upperBottom: data.upperBottom ?? base.dims.upperBottom, upperTop: data.upperTop ?? base.dims.upperTop },
    finish: { ...base.finish, ...(typeof data.front === 'string' ? { front: data.front, frontName: 'מהתמונה' } : {}) },
  });
  return { project, notes };
}

/** Open Claude: the desktop app supports a prefilled prompt; elsewhere the user pastes it. */
export function claudeLink(prompt: string, desktop: boolean): string {
  return desktop ? `claude://claude.ai/new?q=${encodeURIComponent(prompt)}` : 'https://claude.ai/new';
}
