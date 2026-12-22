import * as THREE from 'three'
import { shape } from '../shape'
import Vec3 from '../math/Vec3'
import Settings from '../Settings'
import type Style from '../Style'
import { createGeometry, createMesh, createMeshMaterial } from '../rendering'
import type { Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing

export default class Water {
  readonly position: Vec3
  readonly top: Float32Array
  readonly style: Style

  private readonly phase: number
  private material: THREE.MeshBasicMaterial | null = null

  constructor(position: Vec3Tuple, height: number, width: number, style: Style) {
    this.position = new Vec3((-position[1] - 0.5) * s, (-position[0] - 0.5) * s, -position[2])
    this.style = style
    this.phase = (position[0] * 0.7 + position[1] * 1.3 + position[2]) * 0.8

    this.top = shape([
      [0, 0, 0],
      [width * s, 0, 0],
      [width * s, height * s, 0],
      [0, height * s, 0]
    ])
  }

  createRenderable(nextOrder: () => number): THREE.Mesh {
    const geometry = createGeometry(this.top)
    const material = createMeshMaterial(this.style.top.fill)
    this.material = material
    const mesh = createMesh(geometry, material, nextOrder())
    mesh.position.set(this.position[0], this.position[1], this.position[2])
    return mesh
  }

  draw(time: number): void {
    if (!this.material) return
    const base = this.style.top.fill
    const wave = 0.82 + 0.18 * Math.sin(time * 2.4 + this.phase)
    this.material.color.setRGB(
      base[0] * wave,
      base[1] * wave,
      Math.min(1, base[2] * wave),
      THREE.LinearSRGBColorSpace
    )
  }
}
