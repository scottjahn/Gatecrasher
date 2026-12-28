/** Copies of one thing that stands or flies about, in one draw call: hazards, crates and everything the crew throws. */
import { AdditiveBlending, type BufferGeometry, DoubleSide, type InstancedBufferGeometry, type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';
import { changing, copiesOf, patch, send } from './instances.ts';

const DECLARE = /* glsl */ `
  attribute vec4 place; // sideways, up, forwards, and how it is turned
  attribute vec2 size;  // across, and up

  vec3 turnedBy(vec3 v, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s);
  }
`;

export class Props {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly place;
  private readonly size;
  private readonly most: number;
  private filled = 0;

  /** `lit` things have a bright and a dark side. Others are the same all over. Things that `glow` only make brighter what is behind them. */
  constructor(shape: BufferGeometry, most: number, lit: boolean, glow = false) {
    this.most = most;
    this.place = changing(most, 4);
    this.size = changing(most, 2);
    const material: Material = lit ? new MeshLambertMaterial({ vertexColors: true }) : new MeshBasicMaterial({ vertexColors: true, ...(glow && { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }) });
    this.mesh = new Mesh(
      copiesOf(shape, { place: this.place, size: this.size }),
      patch(material, {
        declare: DECLARE,
        place: 'vec3 transformed = turnedBy(position * vec3(size.x, size.y, size.x), place.w) + place.xyz;',
        normal: lit ? 'vec3 objectNormal = turnedBy(normal, place.w);' : undefined,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  get count(): number {
    return this.mesh.geometry.instanceCount;
  }

  begin(): void {
    this.filled = 0;
  }

  put(x: number, y: number, z: number, turn = 0, across = 1, up = across): void {
    if (this.filled === this.most) return;
    const i = this.filled;
    this.filled += 1;
    this.place.array[i * 4] = x;
    this.place.array[i * 4 + 1] = y;
    this.place.array[i * 4 + 2] = z;
    this.place.array[i * 4 + 3] = turn;
    this.size.array[i * 2] = across;
    this.size.array[i * 2 + 1] = up;
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.filled;
    send(this.place, this.filled);
    send(this.size, this.filled);
  }
}
