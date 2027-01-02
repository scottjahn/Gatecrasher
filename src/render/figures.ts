/** A crowd of people in one draw call, and their shadows in another. The shader walks, throws, bursts and tumbles them. */
import { BufferAttribute, type BufferGeometry, CircleGeometry, Color, Group, InstancedBufferAttribute, type InstancedBufferGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { SKINS } from '../art/style.ts';
import { changing, copiesOf, patch, send } from './instances.ts';

const DECLARE = /* glsl */ `
  attribute vec3 joint;
  attribute vec2 part;
  attribute vec4 place; // sideways, forwards, size, and how far it has burst from 0 to 1, or been thrown away from 0 to -1
  attribute vec4 pose;  // place in its stride, how much it swings, how far into a throw from 1 to 0, and how brightly it flashes
  attribute vec3 cloth;
  attribute vec3 skin;
  uniform float lift;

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
  float burst = max(place.w, 0.0);
  float toss = max(-place.w, 0.0);
  float whole = 1.0 - burst;
  vec3 transformed = joint + turned(position - joint, limbAngle() + burst * 5.0) * whole;
  float away = part.x * 1.05 + pose.x;
  transformed += vec3(cos(away), 1.3 - burst * 1.9, sin(away)) * burst * 1.4;
  transformed.y += abs(sin(pose.x)) * 0.12 * pose.y * whole;
  if (toss > 0.0) {
    // Head over heels, up and down again.
    vec3 middle = vec3(0.0, 0.5, 0.0);
    transformed = middle + turned(transformed - middle, toss * -10.0) * (1.0 - toss * toss * toss);
    transformed.y += toss * (1.0 - toss) * 9.0;
  }
  // Whoever has been thrown off the lane is not in the air with the others.
  transformed = transformed * place.z + vec3(place.x, place.w < 0.0 ? 0.0 : lift, place.y);
`;

const COLOR = /* glsl */ `
  vColor.rgb *= part.y < 0.5 ? vec3(1.0) : part.y < 1.5 ? cloth : skin;
  vColor.rgb = mix(vColor.rgb, vec3(1.5), pose.w);
`;

const SHADOW = /* glsl */ `
  vec3 transformed = position * place.z * (1.0 - abs(place.w)) * (1.0 - min(0.6, lift * 0.14)) + vec3(place.x, 0.03, place.y);
`;

function inTurn(colors: number[], most: number): InstancedBufferAttribute {
  const all = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
  const color = new Color();
  for (let i = 0; i < most; i++) color.setHex(colors[i % colors.length]).toArray(all.array, i * 3);
  return all;
}

/** Dark in the middle, and nothing at the edge. */
function softCircle(radius: number): BufferGeometry {
  const circle = new CircleGeometry(radius * 1.25, 12).rotateX(-Math.PI / 2);
  const corners = circle.getAttribute('position').count;
  const color = new Float32Array(corners * 4);
  // The first corner is the middle.
  for (let i = 0; i < corners; i++) color.set([0.03, 0.01, 0.08, i ? 0 : 0.75], i * 4);
  return circle.setAttribute('color', new BufferAttribute(color, 4));
}

export class Figures {
  readonly group = new Group();
  private readonly people: Mesh<InstancedBufferGeometry, MeshLambertMaterial>;
  private readonly shade: Mesh<InstancedBufferGeometry>;
  private readonly place: InstancedBufferAttribute;
  private readonly pose: InstancedBufferAttribute;
  private readonly most: number;
  private readonly uniforms = { lift: { value: 0 } };
  private filled = 0;

  /** The colours of cloth go round in turn, and so do those of skin. Both stay with the place in the list. */
  constructor(figure: BufferGeometry, most: number, shadow: number, clothes: number[] = [0xffffff]) {
    this.most = most;
    this.place = changing(most, 4);
    this.pose = changing(most, 4);
    const cloth = inTurn(clothes, most);
    const skin = inTurn(SKINS, most);
    this.people = new Mesh(
      copiesOf(figure, { place: this.place, pose: this.pose, cloth, skin }),
      patch(new MeshLambertMaterial({ vertexColors: true }), {
        declare: DECLARE,
        place: PLACE,
        normal: 'vec3 objectNormal = turned(normal, limbAngle());',
        color: COLOR,
        uniforms: this.uniforms,
      }),
    );
    // Shadows use the same list of places, which is sent only once.
    this.shade = new Mesh(
      copiesOf(softCircle(shadow), { place: this.place }),
      patch(new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), {
        declare: 'attribute vec4 place;\nuniform float lift;',
        place: SHADOW,
        uniforms: this.uniforms,
      }),
    );
    this.people.frustumCulled = false;
    this.shade.frustumCulled = false;
    this.group.add(this.shade, this.people);
  }

  /** Gives back what it holds on the graphics chip. */
  dispose(): void {
    for (const { geometry, material } of [this.people, this.shade]) {
      geometry.dispose();
      (material as MeshLambertMaterial).dispose();
    }
  }

  get count(): number {
    return this.people.geometry.instanceCount;
  }

  /** Lights them all up: how white and how red, from 0 to 1. */
  glow(white: number, red: number): void {
    this.people.material.emissive.setRGB(white + red, white + red * 0.12, white);
  }

  /** How high all of them are in the air. Their shadows stay on the ground. */
  set lift(metres: number) {
    this.uniforms.lift.value = metres;
  }

  set shadows(on: boolean) {
    this.shade.visible = on;
  }

  begin(): void {
    this.filled = 0;
  }

  put(x: number, z: number, size: number, stride: number, swing: number, throwing = 0, burst = 0, flash = 0): void {
    if (this.filled === this.most) return;
    const place = this.place.array;
    const pose = this.pose.array;
    const p = this.filled * 4;
    this.filled += 1;
    place[p] = x;
    place[p + 1] = z;
    place[p + 2] = size;
    place[p + 3] = burst;
    pose[p] = stride;
    pose[p + 1] = swing;
    pose[p + 2] = throwing;
    pose[p + 3] = flash;
  }

  end(): void {
    this.people.geometry.instanceCount = this.filled;
    this.shade.geometry.instanceCount = this.filled;
    send(this.place, this.filled);
    send(this.pose, this.filled);
  }
}
