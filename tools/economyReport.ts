/** `npm run economy` plays careers from an empty save, and says how long everything takes. */
import { UPGRADES } from '../src/progress/upgrades.ts';
import { liveAll, type Career, type CareerJob } from './careers.ts';
import { readLevels } from './levels.ts';

const PEOPLE = 24;
const TO_THE_END = 8;
const levels = readLevels();
const mean = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / Math.max(1, list.length);
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

const players = ['beginner', 'casual'] as const;
const jobs = players.flatMap((player): CareerJob[] => [
  ...Array.from({ length: PEOPLE }, (_, seed) => ({ player, seed, toTheEnd: seed < TO_THE_END })),
  ...Array.from({ length: PEOPLE }, (_, seed) => ({ player, seed, thrifty: true })),
]);
const careers = await liveAll(jobs);
const all = Object.values(UPGRADES).reduce((sum, { most }) => sum + most, 0);

for (const player of players) {
  const of = (test: (job: CareerJob) => boolean): Career[] => careers.filter((_, i) => jobs[i].player === player && test(jobs[i]));
  const buying = of(({ thrifty }) => !thrifty);
  const thrifty = of((job) => !!job.thrifty);
  const list = (careers: Career[], what: (career: Career, i: number) => number) => levels.map((_, i) => mean(careers.map((career) => what(career, i))).toFixed(1).padStart(5)).join('');
  console.log(`\n${player}, ${PEOPLE} careers`);
  console.log(`  level                 ${levels.map((_, i) => String(i + 1).padStart(5)).join('')}`);
  console.log(`  runs to win it        ${list(buying, ({ tries }, i) => tries[i])}   the most: ${Math.max(...buying.flatMap(({ tries }) => tries))}`);
  console.log(`  without buying        ${list(thrifty, ({ tries }, i) => tries[i])}   the most: ${Math.max(...thrifty.flatMap(({ tries }) => tries))}`);
  console.log(`  stars at first        ${list(buying, ({ stars }, i) => stars[i])}`);
  console.log(`  last level won after ${mean(buying.map(({ runs }) => runs)).toFixed(0)} runs and ${mean(buying.map(({ minutes }) => minutes)).toFixed(0)} minutes, with ${mean(buying.map(({ upgrades }) => upgrades)).toFixed(0)} of ${all} upgrades and ${mean(buying.map(({ allStars }) => allStars)).toFixed(0)} stars`);
  const patient = of(({ toTheEnd }) => !!toTheEnd);
  const steps = [1, 2, 4, 8, 12, 16, 20, 25, 30, 35, all];
  console.log(`  upgrade number        ${steps.map((n) => String(n).padStart(5)).join('')}`);
  console.log(`  bought after run      ${steps.map((n) => String(middle(patient.map(({ bought }) => bought[n - 1] ?? Infinity))).padStart(5)).join('')}`);
}
