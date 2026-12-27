/** Everything the crew has thrown. */
import { BoxGeometry, type InstancedBufferGeometry, Mesh, MeshBasicMaterial } from 'three';
import { MOST_SHOTS } from '../sim/rules.ts';
import { changing, copiesOf, patch, send } from './instances.ts';

export class Shots {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly place = changing(MOST_SHOTS, 2);
  private filled = 0;

  constructor() {
    this.mesh = new Mesh(
      copiesOf(new BoxGeometry(0.14, 0.14, 0.5), { place: this.place }),
      patch(new MeshBasicMaterial({ color: 0xfff6e0 }), {
        declare: 'attribute vec2 place;',
        place: 'vec3 transformed = position + vec3(place.x, 0.65, place.y);',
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

  put(x: number, z: number): void {
    if (this.filled === MOST_SHOTS) return;
    this.place.array[this.filled * 2] = x;
    this.place.array[this.filled * 2 + 1] = z;
    this.filled += 1;
  }

  end(): void {
    this.mesh.geometry.instanceCount = this.filled;
    send(this.place, this.filled);
  }
}
