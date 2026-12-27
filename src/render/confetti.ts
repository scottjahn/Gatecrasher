/**
 * What is left of a guard. Only for show, so it may use real chance. Each piece is sent to the graphics chip once, when
 * it is thrown, and the shader works out where it is from its age.
 */
import { BoxGeometry, Color, InstancedBufferAttribute, type InstancedBufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import { changing, copiesOf, patch } from './instances.ts';

const COLORS = [0xffd23f, 0xff5d8f, 0x4de1c1, 0x7aa8ff, 0xfff6e0];
const MOST = 600;
const LASTS = 0.75;

const DECLARE = /* glsl */ `
  attribute vec4 origin; // sideways, metres up the lane, when it was thrown, and how it is turned
  attribute vec4 push;   // speed sideways, up and forwards, and how long it lasts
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
  transformed += vec3(origin.x + push.x * age, max(0.05, 0.8 + push.y * age - 7.0 * age * age), walked - origin.y - push.z * age);
`;

export class Confetti {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  /** Pieces thrown for each one asked for, from 0 to 1. */
  amount = 1;
  private readonly origin = changing(MOST, 4);
  private readonly push = changing(MOST, 4);
  private readonly uniforms = { now: { value: 0 }, walked: { value: 0 } };
  private next = 0;
  private owed = 0;

  constructor() {
    const tint = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    const color = new Color();
    for (let i = 0; i < MOST; i++) color.setHex(COLORS[i % COLORS.length]).toArray(tint.array, i * 3);
    this.mesh = new Mesh(
      copiesOf(new BoxGeometry(0.17, 0.17, 0.04), { origin: this.origin, push: this.push, color: tint }),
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

  burst(x: number, at: number, many: number): void {
    // Whole pieces only, and the fractions are saved up for the next burst.
    this.owed += many * this.amount;
    for (; this.owed >= 1; this.owed -= 1) {
      // The oldest piece makes way when all are in the air.
      const p = this.next * 4;
      this.next = (this.next + 1) % MOST;
      const origin = this.origin.array;
      const push = this.push.array;
      origin[p] = x;
      origin[p + 1] = at;
      origin[p + 2] = this.uniforms.now.value;
      origin[p + 3] = Math.random() * 6;
      push[p] = (Math.random() - 0.5) * 5;
      push[p + 1] = 2 + Math.random() * 4;
      push[p + 2] = Math.random() * 5;
      push[p + 3] = LASTS * (0.6 + Math.random() * 0.4);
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
