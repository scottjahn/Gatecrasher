/** Decides what a run sounds like: which sound goes with what happened, and how the music follows along. */
import { gateMood } from '../sim/gates.ts';
import { BOSS_STOP } from '../sim/rules.ts';
import type { World } from '../sim/world.ts';
import type { SoundName } from './sounds.ts';
import type { Mix } from './speaker.ts';

/** What of the speaker is needed here. Tests bring their own. */
export interface Player {
  play(name: SoundName, volume?: number, pitch?: number): void;
  mix(mix: Mix, seconds: number): void;
}

/** From outside there is only a thump through the wall. */
const OUTSIDE: Mix = { drums: 0.8, bass: 0.9, chords: 0.7, lead: 0, boss: 0, clear: 340 };
const THROWN_OUT: Mix = { ...OUTSIDE, clear: 220 };
const PAUSED = 300;
const INSIDE: Mix = { drums: 1, bass: 0.9, chords: 0.9, lead: 1, boss: 0, clear: 15_000 };
const FIGHT: Mix = { drums: 1, bass: 0, chords: 0, lead: 0, boss: 0.9, clear: 9000 };
/** What gets through at the start of the lane, and in front of the door. */
const FAR_OFF = 1100;
const AT_THE_DOOR = 9000;
/** Metres after which the music is at its clearest, whatever is left of the way. */
const FARTHEST = 700;

/** The steps of a gate that is shot up, in half tones. They stay in key, and start again after ten. */
const LADDER = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
export const ladder = (value: number): number => 2 ** (LADDER[((Math.round(value) % 10) + 10) % 10] / 12);

/** The music on the way: the nearer the door, the more of it there is and the clearer it gets. `near` goes from 0 to 1. */
export function onTheWay(near: number): Mix {
  const coming = (from: number) => Math.min(1, Math.max(0, (near - from) / 0.15));
  return { drums: 1, bass: 0.9, chords: 0.8 * coming(0.1), lead: 0.9 * coming(0.4), boss: 0, clear: FAR_OFF * (AT_THE_DOOR / FAR_OFF) ** near };
}

export class RunSound {
  private readonly player: Player;
  private threw = 0;
  private warned = false;
  /** Guests that came along in this run. */
  private joined = 0;
  private scene = '';

  constructor(player: Player) {
    this.player = player;
  }

  reset(): void {
    this.threw = 0;
    this.joined = 0;
    this.warned = false;
  }

  /** Takes in what happened in the last step. */
  take(world: World): void {
    const { player } = this;
    const { events, happened, throwing, crew, boss, phase } = world;
    if (throwing.next > this.threw) player.play(crew.weapon, Math.min(1, 0.45 + crew.count / 150), 0.94 + (throwing.next % 5) * 0.03);
    this.threw = throwing.next;
    for (let i = 0; i < happened; i++) {
      const { type, prize, before, after } = events[i];
      if (type === 'hit') player.play('hit', 0.6, 0.9 + (i % 4) * 0.08);
      else if (type === 'guardOut') player.play('out', 0.8, 0.85 + (world.knockedOut % 6) * 0.07);
      else if (type === 'bump') player.play('bump', 0.9, 0.9 + (crew.count % 4) * 0.08);
      else if (type === 'tripped') player.play('trip');
      else if (type === 'gateRaised') player.play('raise', 1, ladder(prize!.value));
      else if (type === 'gateOpened') player.play('open');
      else if (type === 'gateShut') player.play('shut');
      else if (type === 'crate') player.play(prize!.weapon ? 'weapon' : 'crate');
      else if (type === 'gate') this.gate(gateMood(prize!), before, after);
      else if (type === 'blast') player.play('blast', after > 0 ? 1 : 0.7, before > 2 ? 0.8 : 1.1);
      else if (type === 'topple') player.play('topple');
      else if (type === 'flash') player.play('shutter', after > 0 ? 1 : 0.6);
      else if (type === 'joined') player.play('join', 0.9, ladder(this.joined++));
      else if (type === 'offended') player.play('offend');
      else if (type === 'lit') player.play('light');
      else if (type === 'whistle') player.play('whistle');
      else if (type === 'bounced') player.play('bounce');
      else if (type === 'blow') player.play('blow', after < before ? 1 : 0.6);
      else if (type === 'won') {
        player.play('won');
        player.play('cheer');
      } else if (type === 'lost') player.play('lost');
    }
    const warning = phase === 'boss' && boss.warning && boss.strips[0].half > 0;
    if (warning && !this.warned) player.play('warning');
    this.warned = warning;
  }

  private gate(mood: ReturnType<typeof gateMood>, before: number, after: number): void {
    if (mood === 'weapon') this.player.play('weapon');
    else if (mood === 'bad' || after < before) this.player.play('bad');
    else if (mood === 'good') this.player.play('good');
    else this.player.play('tap');
  }

  /** Call this every frame. The music changes only when there is a reason to. */
  draw({ phase, walked, boss, tick }: World, playing: boolean): void {
    // The party without end is as clear as it gets long before the door.
    const near = Math.min(1, walked / Math.min(FARTHEST, boss.at - BOSS_STOP));
    // Fine enough that nobody hears the steps, and no work in between.
    const step = Math.floor(near * 40);
    const scene = phase === 'won' || phase === 'lost' ? phase : tick === 0 ? 'outside' : `${playing ? '' : 'paused '}${phase === 'boss' ? phase : step}`;
    if (scene === this.scene) return;
    const before = this.scene;
    this.scene = scene;
    if (phase === 'won') this.player.mix(INSIDE, 1);
    else if (phase === 'lost') this.player.mix(THROWN_OUT, 0.8);
    else if (tick === 0) this.player.mix(OUTSIDE, 0.8);
    else {
      const mix = phase === 'boss' ? FIGHT : onTheWay(step / 40);
      this.player.mix(playing ? mix : { ...mix, clear: PAUSED }, before.startsWith('paused') || !playing ? 0.25 : 0.6);
    }
  }
}
