/** Gate sums. A gate either adds a number (below zero it takes away) or multiplies (below 1 it divides). */
import { MOST_CREW } from './rules.ts';

export type GateKind = 'add' | 'times';

/**
 * `value` for 'add' is the number itself. For 'times' it is a place on a ladder with no fractions to read:
 * 3 is x3, 2 is x2, 1 is x1, 0 is ÷2, -1 is ÷3 and so on.
 */
export interface GateSum {
  kind: GateKind;
  value: number;
}

export function through({ kind, value }: GateSum, crew: number): number {
  const after = kind === 'add' ? crew + value : value >= 1 ? crew * value : Math.ceil(crew / (2 - value));
  return Math.min(MOST_CREW, Math.max(0, after));
}

/** What is written on the gate. */
export function gateLabel({ kind, value }: GateSum): string {
  if (kind === 'add') return value < 0 ? `−${-value}` : `+${value}`;
  return value >= 1 ? `×${value}` : `÷${2 - value}`;
}

/** Whether going through leaves the crew bigger, smaller or as it was. */
export function gateMood({ kind, value }: GateSum): 'good' | 'bad' | 'nothing' {
  const nothing = kind === 'add' ? 0 : 1;
  return value > nothing ? 'good' : value < nothing ? 'bad' : 'nothing';
}
