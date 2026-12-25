/** Many copies of one box, written afresh every frame and drawn in one go. */
import { BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshLambertMaterial } from 'three';

export class Crowd {
  readonly mesh: InstancedMesh;
  private readonly place = new Matrix4();
  private readonly tint = new Color();
  private readonly most: number;
  private filled = 0;

  constructor(most: number, width: number, height: number, depth: number, color = 0xffffff) {
    this.most = most;
    // Standing on the ground, so growing makes it taller instead of sinking it.
    const box = new BoxGeometry(width, height, depth).translate(0, height / 2, 0);
    this.mesh = new InstancedMesh(box, new MeshLambertMaterial({ color }), most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  get count(): number {
    return this.mesh.count;
  }

  begin(): void {
    this.filled = 0;
  }

  put(x: number, y: number, z: number, wide = 1, high = wide): void {
    if (this.filled === this.most) return;
    this.mesh.setMatrixAt(this.filled++, this.place.makeScale(wide, high, wide).setPosition(x, y, z));
  }

  end(): void {
    this.mesh.count = this.filled;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Colours stay with the place in the list. */
  paint(index: number, color: number): void {
    this.mesh.setColorAt(index, this.tint.setHex(color));
  }
}
