import { shape } from '../shape'
import Prism from '../physics/Prism'
import Vec3 from '../math/Vec3'
import Settings from '../Settings'
import type { Collidable, Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing

export default class Flat implements Collidable {
  readonly height: number
  readonly position: Vec3
  readonly sides: Float32Array[]
  readonly top: Float32Array
  readonly bottom: number[]
  readonly prism: Prism

  constructor(position: Vec3Tuple, height: number) {
    this.height = height
    this.position = new Vec3(-position[1], -position[0], -position[2])

    this.sides = [
      shape([ // back left
        [1, 0, -height],
        [1, 0, 0],
        [0, 0, 0],
        [0, 0, -height]
      ], this.position), shape([ // front left
        [1, 1, -height],
        [1, 1, 0],
        [1, 0, 0],
        [1, 0, -height]
      ], this.position), shape([ // front right
        [1, 1, -height],
        [1, 1, 0],
        [0, 1, 0],
        [0, 1, -height]
      ], this.position), shape([ // back right
        [0, 1, -height],
        [0, 1, 0],
        [0, 0, 0],
        [0, 0, -height]
      ], this.position)
    ]

    this.top = shape([
      [0, 0, -height],
      [1, 0, -height],
      [1, 1, -height],
      [0, 1, -height]
    ], this.position)

    const x = this.position[0]
    const y = this.position[1]
    const z = this.position[2]
    this.bottom = [
      (x - 0.5) * s, (y + 0.5) * s, z,
      (x + 0.5) * s, (y + 0.5) * s, z,
      (x + 0.5) * s, (y + 0.5) * s, z,
      (x + 0.5) * s, (y - 0.5) * s, z
    ]

    this.prism = new Prism(this.position, [height, height, height, height])
  }
}
