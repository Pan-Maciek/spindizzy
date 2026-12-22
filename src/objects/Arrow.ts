import type * as THREE from 'three'
import Settings from '../Settings'
import Vec3 from '../math/Vec3'
import type Style from '../Style'
import { createGeometry, createMesh, createMeshMaterial } from '../rendering'
import type { Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing

export default class Arrow {
  readonly position: Vec3
  readonly shape: Float32Array
  readonly style: Style

  constructor(position: Vec3Tuple, dir: number, style: Style) {
    this.position = new Vec3((-position[1] - 0.5) * s, (-position[0] - 0.5) * s, -position[2])
    this.style = style

    switch (dir) {
      case 0:
        this.shape = new Float32Array([
          0.5, 0.1, 0.0, 0.1, 0.5, 0.0, 0.9, 0.5, 0.0,
          0.4, 0.5, 0.0, 0.4, 0.9, 0.0, 0.6, 0.9, 0.0,
          0.6, 0.5, 0.0, 0.4, 0.5, 0.0, 0.6, 0.9, 0.0
        ])
        break
      case 1:
        this.shape = new Float32Array([
          0.1, 0.5, 0.0, 0.5, 0.1, 0.0, 0.5, 0.9, 0.0,
          0.5, 0.4, 0.0, 0.9, 0.4, 0.0, 0.9, 0.6, 0.0,
          0.5, 0.6, 0.0, 0.5, 0.4, 0.0, 0.9, 0.6, 0.0
        ])
        break
      case 2:
        this.shape = new Float32Array([
          0.5, 0.9, 0.0, 0.9, 0.5, 0.0, 0.1, 0.5, 0.0,
          0.6, 0.5, 0.0, 0.6, 0.1, 0.0, 0.4, 0.1, 0.0,
          0.4, 0.5, 0.0, 0.6, 0.5, 0.0, 0.4, 0.1, 0.0
        ])
        break
      case 3:
        this.shape = new Float32Array([
          0.9, 0.5, 0.0, 0.5, 0.9, 0.0, 0.5, 0.1, 0.0,
          0.5, 0.6, 0.0, 0.1, 0.6, 0.0, 0.1, 0.4, 0.0,
          0.5, 0.4, 0.0, 0.5, 0.6, 0.0, 0.1, 0.4, 0.0
        ])
        break
      default:
        throw new Error(`Unknown arrow direction: ${dir}`)
    }
  }

  createRenderable(nextOrder: () => number): THREE.Mesh {
    const geometry = createGeometry(this.shape)
    const mesh = createMesh(geometry, createMeshMaterial(this.style.sides.fill), nextOrder())
    mesh.position.set(this.position[0], this.position[1], this.position[2])
    return mesh
  }

  draw(_time: number): void {}
}
