/** Helpers for drawing many copies of one shape in one go, with their places worked out in the shader. */
import { type BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, type Material } from 'three';

/** Numbers that differ from copy to copy and are written afresh every frame. */
export function changing(most: number, size: number): InstancedBufferAttribute {
  return new InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
}

/** Sends only the first `count` copies to the graphics chip. */
export function send(attribute: InstancedBufferAttribute, count: number): void {
  if (count === 0) return;
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

export function copiesOf(shape: BufferGeometry, attributes: Record<string, InstancedBufferAttribute>): InstancedBufferGeometry {
  const copies = new InstancedBufferGeometry();
  copies.setIndex(shape.getIndex());
  for (const name of Object.keys(shape.attributes)) copies.setAttribute(name, shape.getAttribute(name));
  for (const [name, attribute] of Object.entries(attributes)) copies.setAttribute(name, attribute);
  copies.instanceCount = 0;
  return copies;
}

export interface Patch {
  /** Goes before the vertex shader. */
  declare: string;
  /** Sets `transformed`, the place of a corner in the scene. */
  place: string;
  /** Sets `objectNormal`, for materials with light. */
  normal?: string;
  /** Changes `vColor`. */
  color?: string;
  uniforms?: Record<string, { value: unknown }>;
}

/** Puts our own steps into one of three.js's materials, which keeps its light, fog and colours. */
export function patch<T extends Material>(material: T, { declare, place, normal, color, uniforms = {} }: Patch): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const replace = (chunk: string, code: string) => {
      if (!shader.vertexShader.includes(chunk)) throw new Error(`This version of three.js has no ${chunk}`);
      shader.vertexShader = shader.vertexShader.replace(chunk, code);
    };
    shader.vertexShader = `${declare}\n${shader.vertexShader}`;
    replace('#include <begin_vertex>', place);
    if (normal) replace('#include <beginnormal_vertex>', normal);
    if (color) replace('#include <color_vertex>', `#include <color_vertex>\n${color}`);
  };
  // Materials with the same code share one program, and others must not.
  material.customProgramCacheKey = () => [declare, place, normal, color].join('|');
  return material;
}
