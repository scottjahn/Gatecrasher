/** A crowd of people in one draw call, and their shadows in another. The shader walks, throws and bursts them. */
import { type BufferGeometry, CircleGeometry, Color, Group, InstancedBufferAttribute, type InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { changing, copiesOf, patch, send } from './instances.ts';

const DECLARE = /* glsl */ `
  attribute vec3 joint;
  attribute vec2 part;
  attribute vec4 place; // sideways, forwards, size, and how far it has burst from 0 to 1
  attribute vec3 pose;  // place in its stride, how much it swings, and how far into a throw from 1 to 0
  attribute vec3 tint;

  vec3 turned(vec3 v, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c);
  }

  float limbAngle() {
    if (part.x < 1.5) return 0.0;
    float swing = sin(pose.x) * pose.y * (mod(part.x, 2.0) * 2.0 - 1.0);
    if (part.x > 3.5) return -swing;
    return part.x > 2.5 ? mix(swing, 2.7, pose.z) : swing;
  }
`;

const PLACE = /* glsl */ `
  float burst = place.w;
  float whole = 1.0 - burst;
  vec3 transformed = joint + turned(position - joint, limbAngle() + burst * 5.0) * whole;
  float away = part.x * 1.05 + pose.x;
  transformed += vec3(cos(away), 1.3 - burst * 1.9, sin(away)) * burst * 1.4;
  transformed.y += abs(sin(pose.x)) * 0.12 * pose.y * whole;
  transformed = transformed * place.z + vec3(place.x, 0.0, place.y);
`;

const SHADOW = /* glsl */ `
  vec3 transformed = position * place.z * (1.0 - place.w) + vec3(place.x, 0.03, place.y);
`;

export class Figures {
  readonly group = new Group();
  private readonly people: Mesh<InstancedBufferGeometry, MeshLambertMaterial>;
  private readonly shade: Mesh<InstancedBufferGeometry>;
  private readonly place: InstancedBufferAttribute;
  private readonly pose: InstancedBufferAttribute;
  private readonly most: number;
  private filled = 0;

  /** Colours go round in turn, and stay with the place in the list. */
  constructor(figure: BufferGeometry, most: number, colors: number[], shadow: number) {
    this.most = most;
    this.place = changing(most, 4);
    this.pose = changing(most, 3);
    const tint = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    const color = new Color();
    for (let i = 0; i < most; i++) color.setHex(colors[i % colors.length]).toArray(tint.array, i * 3);

    this.people = new Mesh(
      copiesOf(figure, { place: this.place, pose: this.pose, tint }),
      patch(new MeshLambertMaterial({ vertexColors: true }), {
        declare: DECLARE,
        place: PLACE,
        normal: 'vec3 objectNormal = turned(normal, limbAngle());',
        color: 'vColor.rgb *= mix(vec3(1.0), tint, part.y);',
      }),
    );
    // Shadows use the same list of places, which is sent only once.
    this.shade = new Mesh(
      copiesOf(new CircleGeometry(shadow, 10).rotateX(-Math.PI / 2), { place: this.place }),
      patch(new MeshBasicMaterial({ color: 0x140a28, transparent: true, opacity: 0.34, depthWrite: false }), {
        declare: 'attribute vec4 place;',
        place: SHADOW,
      }),
    );
    this.people.frustumCulled = false;
    this.shade.frustumCulled = false;
    this.group.add(this.shade, this.people);
  }

  get count(): number {
    return this.people.geometry.instanceCount;
  }

  /** Lights them all up, from 0 to 1. */
  set glow(strength: number) {
    this.people.material.emissive.setScalar(strength);
  }

  set shadows(on: boolean) {
    this.shade.visible = on;
  }

  begin(): void {
    this.filled = 0;
  }

  put(x: number, z: number, size: number, stride: number, swing: number, throwing = 0, burst = 0): void {
    if (this.filled === this.most) return;
    const place = this.place.array;
    const pose = this.pose.array;
    const p = this.filled * 4;
    const q = this.filled * 3;
    this.filled += 1;
    place[p] = x;
    place[p + 1] = z;
    place[p + 2] = size;
    place[p + 3] = burst;
    pose[q] = stride;
    pose[q + 1] = swing;
    pose[q + 2] = throwing;
  }

  end(): void {
    this.people.geometry.instanceCount = this.filled;
    this.shade.geometry.instanceCount = this.filled;
    send(this.place, this.filled);
    send(this.pose, this.filled);
  }
}
