/** The only way a run moves on. Nothing here may touch the screen, a clock or `Math.random`. */
import { moveBoss } from './boss.ts';
import { fly, receive, steer } from './crew.ts';
import { moveGuards, wakeGuards } from './guards.ts';
import { moveLights } from './lights.ts';
import { BOSS_STOP, MARCH_SPEED, STEP } from './rules.ts';
import { moveShots, setOff, throwShots } from './shots.ts';
import { tell, turnOf, type World } from './state.ts';
import { moveThings } from './things.ts';

export { newWorld, startAt } from './setUp.ts';
export type * from './state.ts';

/** What the player asks for in a step: where the middle of the crew should be. */
export interface Steering {
  x: number;
}

/** Gates further ahead than this do not slide yet. */
const AHEAD = 100;

export const isOver = ({ phase }: World): boolean => phase === 'won' || phase === 'lost';

/** Moves the world on by one step. */
export function step(world: World, steering: Steering): void {
  world.happened = 0;
  if (isOver(world)) return;
  world.tick += 1;
  steer(world, steering.x);
  slideGates(world);
  if (world.phase === 'marching') march(world);
  wakeGuards(world);
  moveLights(world);
  blow(world);
  throwShots(world);
  moveShots(world);
  fly(world);
  setOff(world);
  moveGuards(world);
  moveThings(world);
  if (world.phase === 'boss') moveBoss(world);
  if (world.crew.count <= 0) end(world, 'lost');
  else if (world.boss.health <= 0) end(world, 'won');
}

function end(world: World, phase: 'won' | 'lost'): void {
  world.phase = phase;
  world.flying = 0;
  tell(world, phase, world.crew.x, world.walked);
}

function slideGates({ gates, nextGate, walked, tick }: World): void {
  for (let i = nextGate; i < gates.length && gates[i].at - walked < AHEAD; i++) {
    const gate = gates[i];
    if (gate.seconds > 0) gate.x = gate.middle + gate.reach * Math.sin(turnOf(gate, tick * STEP) * Math.PI * 2);
  }
}

function blow({ wind, tick }: World): void {
  if (wind.seconds > 0) wind.now = wind.reach * Math.sin(turnOf(wind, tick * STEP) * Math.PI * 2);
}

function march(world: World): void {
  const { gates, crew, boss } = world;
  world.walked += MARCH_SPEED * STEP;
  for (; world.nextGate < gates.length && gates[world.nextGate].at <= world.walked; world.nextGate++) {
    const gate = gates[world.nextGate];
    // Over the top of it.
    if (crew.air > 0) continue;
    // The middle of the crew decides which gate everyone takes.
    if (crew.x < gate.x - gate.half || crew.x >= gate.x + gate.half) continue;
    if (gate.lock > 0) tell(world, 'gateShut', gate.x, gate.at, gate);
    else receive(world, gate, 'gate', crew.x, gate.at);
  }
  if (world.walked >= boss.at - BOSS_STOP) world.phase = 'boss';
}
