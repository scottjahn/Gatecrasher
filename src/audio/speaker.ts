/** Plays the sounds and the music. Browsers allow that only after the first touch, so until then it only gets ready. */
import type { Dish } from './kitchen.ts';
import { LAYERS, type LayerName } from './music.ts';
import type { SoundName } from './sounds.ts';
import { RATE } from './synth.ts';

/** Seconds before the same sound can start again. Without this a big crew would be one long noise. */
const GAPS: Partial<Record<SoundName, number>> = { confetti: 0.1, popper: 0.12, cake: 0.15, laser: 0.13, hit: 0.06, out: 0.05, bump: 0.07, raise: 0.045, blast: 0.08, trip: 0.12, join: 0.06, offend: 0.25, light: 1.2 };
const MOST_AT_ONCE = 24;
/** How loud they are at most. */
const MUSIC = 0.5;
const EFFECTS = 0.8;
/** Half way sounds half as loud this way. */
const loud = (part: number, most: number) => most * part * part;
const LAYER_NAMES = Object.keys(LAYERS) as LayerName[];

/** How loud each layer is, and up to which pitch the music gets through the wall. */
export type Mix = Record<LayerName, number> & { clear: number };

export class Speaker {
  private context: AudioContext | null = null;
  private readonly dishes: Dish[] = [];
  private readonly sounds = new Map<string, AudioBuffer>();
  private readonly layers = new Map<string, AudioBuffer>();
  private readonly gains = new Map<LayerName, GainNode>();
  private readonly lastPlayed = new Map<SoundName, number>();
  private musicOut!: GainNode;
  private soundOut!: GainNode;
  private wall!: BiquadFilterNode;
  private playing = 0;
  private mixed: Mix | null = null;
  /** How loud the player wants them, from 0 to 1. */
  private musicPart = 1;
  private soundPart = 1;

  constructor() {
    try {
      const kitchen = new Worker(new URL('./kitchen.ts', import.meta.url), { type: 'module' });
      kitchen.onmessage = ({ data }: MessageEvent<Dish>) => {
        this.dishes.push(data);
        if (this.context) this.unpack(this.context);
      };
    } catch (error) {
      // The game is just as good in silence.
      console.warn('No sound:', error);
    }
  }

  /** Call this whenever the player touches something. */
  wake(): void {
    // Before the first touch a browser refuses, and complains about it.
    if (typeof AudioContext === 'undefined' || navigator.userActivation?.hasBeenActive === false) return;
    this.context ??= this.build();
    if (this.context.state !== 'running' && !document.hidden) void this.context.resume();
  }

  /** Stops everything while the game is out of sight. */
  sleep(): void {
    void this.context?.suspend();
  }

  set music(part: number) {
    this.musicPart = part;
    this.turn(this.musicOut, loud(part, MUSIC), 0.1);
  }

  set effects(part: number) {
    this.soundPart = part;
    this.turn(this.soundOut, loud(part, EFFECTS), 0.02);
  }

  private build(): AudioContext {
    const context = new AudioContext({ latencyHint: 'interactive' });
    // Keeps many sounds at once from distorting.
    const limiter = new DynamicsCompressorNode(context, { threshold: -10, ratio: 8, attack: 0.003, release: 0.2 });
    limiter.connect(context.destination);
    this.musicOut = new GainNode(context, { gain: loud(this.musicPart, MUSIC) });
    this.soundOut = new GainNode(context, { gain: loud(this.soundPart, EFFECTS) });
    this.wall = new BiquadFilterNode(context, { type: 'lowpass', frequency: this.mixed?.clear ?? 400, Q: 0.4 });
    this.wall.connect(this.musicOut).connect(limiter);
    this.soundOut.connect(limiter);
    this.unpack(context);
    return context;
  }

  private unpack(context: AudioContext): void {
    for (const { kind, name, samples } of this.dishes.splice(0)) {
      const buffer = context.createBuffer(1, samples.length, RATE);
      buffer.copyToChannel(samples, 0);
      (kind === 'sound' ? this.sounds : this.layers).set(name, buffer);
    }
    if (this.layers.size < LAYER_NAMES.length || this.gains.size > 0) return;
    // All together, so that they stay in step.
    const start = context.currentTime + 0.05;
    for (const name of LAYER_NAMES) {
      const gain = new GainNode(context, { gain: this.mixed?.[name] ?? 0 });
      const source = new AudioBufferSourceNode(context, { buffer: this.layers.get(name), loop: true });
      source.connect(gain).connect(this.wall);
      source.start(start);
      this.gains.set(name, gain);
    }
  }

  private turn(node: GainNode | undefined, to: number, seconds: number): void {
    if (this.context) node?.gain.setTargetAtTime(to, this.context.currentTime, seconds);
  }

  /** Changes the music, over about `seconds`. */
  mix(mix: Mix, seconds: number): void {
    this.mixed = mix;
    if (!this.context) return;
    for (const [name, gain] of this.gains) this.turn(gain, mix[name], seconds / 3);
    this.wall.frequency.setTargetAtTime(mix.clear, this.context.currentTime, seconds / 3);
  }

  /** `pitch` is 1 as it was made, and 2 an octave higher. */
  play(name: SoundName, volume = 1, pitch = 1): void {
    const { context } = this;
    const buffer = this.sounds.get(name);
    if (!context || !buffer || !this.soundPart || context.state !== 'running' || this.playing >= MOST_AT_ONCE) return;
    const now = context.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < (GAPS[name] ?? 0)) return;
    this.lastPlayed.set(name, now);
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: pitch });
    const gain = new GainNode(context, { gain: volume });
    source.connect(gain).connect(this.soundOut);
    this.playing += 1;
    source.onended = () => (this.playing -= 1);
    source.start();
  }
}
