/** The worst the game may ever ask of a phone, for as long as it takes to get hot: `docs/MILESTONES.md`, "Performance targets". */
import type { GateRow, HordeSpec, Level } from './level.ts';
import { MARCH_SPEED, MOST_CREW } from './rules.ts';

/** Metres between hordes. With this many guards in each, about 400 are in sight, and 480 at the most. */
const GAP = 30;
const HORDE = 160;

export function stressLevel(minutes: number): Level {
  const length = minutes * 60 * MARCH_SPEED + 100;
  const hordes: HordeSpec[] = [];
  const rows: GateRow[] = [];
  for (let at = 30; at < length + 100; at += GAP) {
    hordes.push({ at, guards: HORDE, health: 150, x: 0, width: 7.2 });
    // Tops up the crew, so that it is as big on screen at the end as at the start.
    rows.push({ at: at + GAP / 2, gates: [{ kind: 'add', value: 200, cost: 9 }, { kind: 'add', value: 200, cost: 9 }] });
  }
  return { crew: MOST_CREW, rows, hordes, boss: { at: length * 2, health: 1 }, throwers: 400 };
}
