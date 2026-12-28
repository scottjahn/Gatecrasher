/**
 * `npm run bots` lets every player play every level and prints how often each wins. `npm run bots -- 3 7` does two levels.
 * From level 11 on they have the upgrades people have by then.
 */
import { playAll, type Job } from './botRuns.ts';
import { PLAYERS, type PlayerName } from './bots.ts';
import { readLevels } from './levels.ts';
import { usualPerks } from './usual.ts';

const RUNS: Record<PlayerName, number> = { idle: 20, random: 40, beginner: 60, casual: 60, greedy: 40, best: 4 };

const wanted = process.argv.slice(2).map(Number);
const levels = readLevels().flatMap((level, i) => (wanted.length === 0 || wanted.includes(i + 1) ? [{ level, number: i + 1 }] : []));
const names = Object.keys(PLAYERS) as PlayerName[];
const jobs = levels.flatMap(({ level, number }) => names.flatMap((player) => Array.from({ length: RUNS[player] }, (_, seed): Job & { number: number } => ({ level, player, seed, number, perks: usualPerks(number) }))));
const results = await playAll(jobs);

const mean = (list: number[]) => Math.round(list.reduce((sum, n) => sum + n, 0) / Math.max(1, list.length));
console.log(`${'wins'.padEnd(26)}${names.map((name) => name.padStart(8)).join('')}   casual: crew before each row and the boss; greedy: seconds, crew left, most; most shots`);
for (const { level, number } of levels) {
  const of = (player: PlayerName) => results.filter((_, i) => jobs[i].number === number && jobs[i].player === player);
  const wins = names.map((player) => `${mean(of(player).map(({ won }) => (won ? 100 : 0)))}%`.padStart(8)).join('');
  const stops = [...level.rows.map(({ at }) => at), level.boss.at - 24.5];
  const along = stops.map((at) => mean(of('casual').flatMap(({ path }) => (path.at(-1)!.walked >= at - 1.6 ? [path.filter(({ walked }) => walked < at).at(-1)!.crew] : []))));
  const greedy = of('greedy');
  const [seconds, crew, most] = [greedy.map((r) => r.seconds), greedy.map((r) => r.crew), greedy.map((r) => r.most)].map(mean);
  const shots = Math.max(...results.filter((_, i) => jobs[i].number === number).map(({ mostShots }) => mostShots));
  console.log(`${`${number} ${level.name}`.padEnd(26)}${wins}   ${along.join(' ')}; ${seconds} s, ${crew}, ${most}; ${shots}`);
}
