/** Flat shapes on the ground that say where something is, or is about to be. Many of them in one draw call. */
import { type BufferGeometry, type InstancedBufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import { changing, copiesOf, patch, send } from './instances.ts';

export class Marks {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly place;
  private readonly color;
  private readonly most: number;
  private filled = 0;

  /** `shape` is one metre across and lies flat. */
  constructor(shape: BufferGeometry, most: number, height: number) {
    this.most = most;
    this.place = changing(most, 4);
    this.color = changing(most, 4);
    this.mesh = new Mesh(
      copiesOf(shape, { place: this.place, color: this.color }),
      patch(new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), {
        declare: 'attribute vec4 place; // sideways, forwards, width and length',
        place: `vec3 transformed = vec3(position.x * place.z + place.x, ${height.toFixed(3)}, position.z * place.w + place.y);`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  begin(): void {
    this.filled = 0;
  }

  /** `color` is red, green and blue from 0 to 1. */
  put(x: number, z: number, width: number, length: number, color: readonly [number, number, number], opacity: number): void {
    if (this.filled === this.most) return;
    const i = this.filled * 4;
    this.filled += 1;
    this.place.array[i] = x;
    this.place.array[i + 1] = z;
    this.place.array[i + 2] = width;
    this.place.array[i + 3] = length;
    this.color.array[i] = color[0];
    this.color.array[i + 1] = color[1];
    this.color.array[i + 2] = color[2];
    this.color.array[i + 3] = opacity;
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.filled;
    send(this.place, this.filled);
    send(this.color, this.filled);
  }
}
