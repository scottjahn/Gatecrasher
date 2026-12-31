/**
 * `npm run weeks` looks for layouts of the parties for a week that are fair, for the lists in `src/sim/weeklyParties.ts`: many
 * ordinary players get in after a try or two, beginners now and then, and nobody who does not care where they stand.
 * `npm run weeks -- 8` looks at one twist only, and tries three times as many.
 */
import { TWISTS, twistLevel } from '../src/sim/weeklyParties.ts';
import { playAll, type Job } from './botRuns.ts';
import type { PlayerName } from './bots.ts';

const wanted = process.argv.slice(2).map(Number);
const TRIED = wanted.length ? 180 : 60;
const WANTED = 6;
/** The part of ordinary players who win a fair one. Among those, the ones nearest to the middle are taken. */
const FAIR = { least: 0.45, middle: 0.65, most: 0.85 };
const HANDS: Partial<Record<PlayerName, number>> = { idle: 5, random: 6, beginner: 8, casual: 20 };
/** Some look fair only by luck. So those are played once more, by others, and these decide. */
const OTHERS = 60;

type Try = Job & { twist: number; seed: number };
const jobsFor = (list: { twist: number; seed: number }[], hands: Partial<Record<PlayerName, number>>, from = 0): Try[] =>
  list.flatMap(({ twist, seed }) => Object.entries(hands).flatMap(([player, many]) => Array.from({ length: many }, (_, hand): Try => ({ level: twistLevel(TWISTS[twist], seed), player: player as PlayerName, seed, hand: from + hand, twist }))));
const median = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1] ?? 0;

const all = TWISTS.flatMap((_, twist) => (wanted.length && !wanted.includes(twist + 1) ? [] : Array.from({ length: TRIED }, (_, i) => ({ twist, seed: i + 1 }))));
const jobs = jobsFor(all, HANDS);
const results = await playAll(jobs);
const found = all.map(({ twist, seed }) => {
  const of = (player: PlayerName) => results.filter((_, i) => jobs[i].twist === twist && jobs[i].seed === seed && jobs[i].player === player);
  const wins = (player: PlayerName) => of(player).filter(({ won }) => won).length / of(player).length;
  const crew = median(of('casual').flatMap((run) => (run.won ? [run.crew] : [])));
  return { twist, seed, casual: wins('casual'), fair: wins('casual') >= FAIR.least && wins('casual') <= FAIR.most && wins('beginner') > 0 && wins('random') < 0.2 && wins('idle') === 0, beginner: wins('beginner'), crew };
});
const likely = found.filter(({ fair }) => fair);
const again = jobsFor(likely, { casual: OTHERS }, 100);
const second = await playAll(again);
for (const one of likely) {
  const mine = second.filter((_, i) => again[i].twist === one.twist && again[i].seed === one.seed);
  one.casual = mine.filter(({ won }) => won).length / OTHERS;
  one.crew = median(mine.flatMap((run) => (run.won ? [run.crew] : [])));
  one.fair = one.casual >= FAIR.least && one.casual <= FAIR.most;
}
const chosen = TWISTS.map((_, i) =>
  found
    .filter(({ twist, fair }) => twist === i && fair)
    .sort((a, b) => Math.abs(a.casual - FAIR.middle) - Math.abs(b.casual - FAIR.middle))
    .slice(0, WANTED),
);
const last = jobsFor(chosen.flat(), { best: 1, greedy: 4 });
const ends = await playAll(last);
TWISTS.forEach(({ name, stars }, i) => {
  if (wanted.length && !wanted.includes(i + 1)) return;
  const fair = found.filter((one) => one.twist === i && one.fair).length;
  console.log(`${name}: ${fair} of ${TRIED} are fair, now ${stars.join(' and ')}. layouts: [${chosen[i].map(({ seed }) => seed).join(', ')}]`);
  for (const { seed, casual, beginner, crew } of chosen[i]) {
    const of = (player: PlayerName) => ends.filter((_, j) => last[j].twist === i && last[j].seed === seed && last[j].player === player);
    const [best] = of('best');
    const percent = (part: number) => `${Math.round(part * 100)}%`.padStart(4);
    console.log(`  ${String(seed).padStart(3)}: beginner ${percent(beginner)}, casual ${percent(casual)} with ${crew}, greedy with ${median(of('greedy').map((run) => run.crew))}, best ${best.won ? `with ${best.crew}` : 'LOSES'}; goals ${twistLevel(TWISTS[i], seed).stars!.join(' ')}`);
  }
});
