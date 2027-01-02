/**
 * What is left of a guard. Only for show, so it may use real chance. Each piece is sent to the graphics chip once, when
 * it is thrown, and the shader works out where it is from its age.
 */
import { BoxGeometry, Color, type InstancedBufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import { COLORS } from '../art/style.ts';
import { changing, copiesOf, patch } from './instances.ts';

const { gold, orange, pink, mint, sky, cream, siren } = COLORS;

export interface Burst {
  colors: Color[];
  /** Metres it comes from: this much to either side, and this high. */
  wide: number;
  high: number;
  /** How fast the pieces fly apart, with 1 as usual. */
  force: number;
}

const burst = (colors: number[], wide = 0, high = 0.8, force = 1): Burst => ({ colors: colors.map((color) => new Color(color)), wide, high, force });

export const BURSTS = {
  party: burst([gold, pink, mint, sky, cream]),
  good: burst([mint, 0x7dffde, cream, mint, gold], 1.7, 1.4, 1.3),
  bad: burst([COLORS.bad, 0xff8fb0, siren, 0x8c2348], 1.7, 1.2, 0.8),
  weapon: burst([gold, orange, cream, COLORS.weapon], 1.7, 1.4, 1.4),
  gold: burst([gold, 0xffdf86, cream], 0.2, 1, 1.1),
  steam: burst([0xffffff, 0xf4dfe6], 0.5, 4.2, 0.5),
  /** What a wave leaves behind. */
  splash: burst([0xffffff, 0xbfe6ff, 0x7fc4f0], 1.9, 0.5, 1.5),
  /** What comes up where the crew comes down, or an astronaut stamps his foot. */
  dust: burst([0xd9dbee, 0xb4b6d2, 0xc9cbe2], 2, 0.3, 1.3),
  cannon: burst([gold, pink, mint, sky, orange, cream], 0.3, 1, 2.6),
};
export type BurstName = keyof typeof BURSTS;

const MOST = 800;
const LASTS = 0.75;

const DECLARE = /* glsl */ `
  attribute vec4 origin; // sideways, metres up the lane, when it was thrown, and how it is turned
  attribute vec4 push;   // speed sideways, up and forwards, and how long it lasts
  attribute float high;
  uniform float now;
  uniform float walked;
`;

const PLACE = /* glsl */ `
  float age = now - origin.z;
  float size = clamp((1.0 - age / push.w) * 4.0, 0.0, 1.0);
  float angle = origin.w + age * 11.0;
  float c = cos(angle);
  float s = sin(angle);
  vec3 transformed = vec3(position.x * c - position.y * s, position.x * s + position.y * c, position.z) * size;
  transformed += vec3(origin.x + push.x * age, max(0.05, high + push.y * age - 7.0 * age * age), walked - origin.y - push.z * age);
`;

export class Confetti {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  /** Pieces thrown for each one asked for, from 0 to 1. */
  amount = 1;
  private readonly origin = changing(MOST, 4);
  private readonly push = changing(MOST, 4);
  private readonly high = changing(MOST, 1);
  private readonly color = changing(MOST, 3);
  private readonly uniforms = { now: { value: 0 }, walked: { value: 0 } };
  private next = 0;
  private owed = 0;

  constructor() {
    this.mesh = new Mesh(
      copiesOf(new BoxGeometry(0.17, 0.17, 0.04), { origin: this.origin, push: this.push, high: this.high, color: this.color }),
      patch(new MeshBasicMaterial({ vertexColors: true }), { declare: DECLARE, place: PLACE, uniforms: this.uniforms }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.geometry.instanceCount = MOST;
    this.clear();
  }

  clear(): void {
    for (let i = 0; i < MOST; i++) {
      this.origin.array[i * 4 + 2] = -1e3;
      this.push.array[i * 4 + 3] = 1;
    }
    this.origin.needsUpdate = true;
    this.push.needsUpdate = true;
  }

  burst(x: number, at: number, many: number, kind: BurstName = 'party'): void {
    const { colors, wide, high, force } = BURSTS[kind];
    // Whole pieces only, and the fractions are saved up for the next burst.
    this.owed += many * this.amount;
    for (; this.owed >= 1; this.owed -= 1) {
      // The oldest piece makes way when all are in the air.
      const n = this.next;
      const p = n * 4;
      this.next = (this.next + 1) % MOST;
      const origin = this.origin.array;
      const push = this.push.array;
      origin[p] = x + (Math.random() - 0.5) * 2 * wide;
      origin[p + 1] = at;
      origin[p + 2] = this.uniforms.now.value;
      origin[p + 3] = Math.random() * 6;
      push[p] = (Math.random() - 0.5) * 5 * force;
      push[p + 1] = (2 + Math.random() * 4) * force;
      push[p + 2] = Math.random() * 5;
      push[p + 3] = LASTS * (0.6 + Math.random() * 0.4) * Math.max(1, force * 0.8);
      this.high.array[n] = high * (wide > 1 ? 0.4 + Math.random() : 1);
      const color = colors[n % colors.length];
      this.color.array[n * 3] = color.r;
      this.color.array[n * 3 + 1] = color.g;
      this.color.array[n * 3 + 2] = color.b;
      this.high.addUpdateRange(n, 1);
      this.color.addUpdateRange(n * 3, 3);
      this.high.needsUpdate = true;
      this.color.needsUpdate = true;
      this.origin.addUpdateRange(p, 4);
      this.push.addUpdateRange(p, 4);
      this.origin.needsUpdate = true;
      this.push.needsUpdate = true;
    }
  }

  draw(walked: number, seconds: number): void {
    this.uniforms.now.value += seconds;
    this.uniforms.walked.value = walked;
  }
}
