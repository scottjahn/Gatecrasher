/** The worst the game may ever ask of a phone, for as long as it takes to get hot: `docs/MILESTONES.md`, "Performance targets". */
import type { GateRow, HazardSpec, HordeSpec, Level } from './level.ts';
import { type GuardKind, MARCH_SPEED, MOST_CREW, type WeaponName } from './rules.ts';

/** Metres between hordes. With this many guards in each, about 400 are in sight, and 480 at the most. */
const GAP = 30;
/** Every horde has all kinds of guards, except photographers: a dazzled crew throws nothing, and gives the phone a rest. */
const HORDE: [GuardKind, number][] = [['bouncer', 104], ['runner', 20], ['doorman', 30], ['pinata', 6]];
const WEAPONS: WeaponName[] = ['confetti', 'popper', 'cake', 'laser'];

export function stressLevel(minutes: number): Level {
  const length = minutes * 60 * MARCH_SPEED + 100;
  const hordes: HordeSpec[] = [];
  const fast = { kind: 'rate', value: 150 } as const;
  const rows: GateRow[] = [{ at: 5, gates: [fast, fast] }];
  const hazards: HazardSpec[] = [];
  for (let at = 30, turn = 0; at < length + 100; at += GAP, turn++) {
    for (const [kind, guards] of HORDE) hordes.push({ at, kind, guards, health: 150, x: 0, width: 7 });
    // Tops up the crew, so that it is as big on screen at the end as at the start, and has it use every weapon in turn.
    const weapon = WEAPONS[Math.floor(turn / 4) % WEAPONS.length];
    rows.push({ at: at + GAP / 2, gates: [{ kind: 'add', value: 400, cost: 9 }, { kind: 'add', value: 400, cost: 9 }] });
    rows.push({ at: at + GAP / 2 + 1, gates: [{ kind: 'weapon', weapon }, { kind: 'weapon', weapon }] });
    hazards.push({ at: at + 10, kind: 'speaker', x: 0, reach: 3, seconds: 4 }, { at: at + 20, kind: 'sprinkler', x: turn % 2 ? 2 : -2, seconds: 3 });
  }
  return { name: 'Stress test', world: 'backyard', crew: MOST_CREW, rows, hordes, hazards, crates: [], lights: [], boss: { kind: 'dad', at: length * 2, health: 1 }, throwers: 400 };
}
