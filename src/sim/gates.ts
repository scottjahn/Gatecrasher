/** What gates and crates do to the crew: add to it, multiply it, make it throw faster, or give it another weapon. */
import { MOST_CREW, type WeaponName } from './rules.ts';

export type PrizeKind = 'add' | 'times' | 'rate' | 'weapon';

/**
 * `value` for 'add' is the number itself, and for 'rate' percent of the usual speed of throwing. For 'times' it is a
 * place on a ladder with no fractions to read: 3 is x3, 2 is x2, 1 is x1, 0 is ÷2, -1 is ÷3 and so on. A 'weapon' has none.
 */
export interface Prize {
  kind: PrizeKind;
  value: number;
  weapon: WeaponName | null;
}

/** How many come out on the other side. */
export function through({ kind, value }: Pick<Prize, 'kind' | 'value'>, crew: number): number {
  if (kind === 'rate' || kind === 'weapon') return crew;
  const after = kind === 'add' ? crew + value : value >= 1 ? crew * value : Math.ceil(crew / (2 - value));
  return Math.min(MOST_CREW, Math.max(0, after));
}

const signed = (value: number): string => (value < 0 ? `−${-value}` : `+${value}`);

/** What is written on the gate. A weapon has a picture instead. */
export function gateLabel({ kind, value }: Pick<Prize, 'kind' | 'value'>): string {
  if (kind === 'weapon') return '';
  if (kind === 'rate') return `${signed(value)}%`;
  if (kind === 'add') return signed(value);
  return value >= 1 ? `×${value}` : `÷${2 - value}`;
}

/** Whether going through leaves the crew better off, worse off or as it was. */
export function gateMood({ kind, value }: Pick<Prize, 'kind' | 'value'>): 'good' | 'bad' | 'nothing' | 'weapon' {
  if (kind === 'weapon') return 'weapon';
  const nothing = kind === 'times' ? 1 : 0;
  return value > nothing ? 'good' : value < nothing ? 'bad' : 'nothing';
}
