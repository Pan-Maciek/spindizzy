import { shape } from '../shape'
import Prism from '../physics/Prism'
import Vec3 from '../math/Vec3'
import Settings from '../Settings'
import type { Collidable, Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing

export default class Slide implements Collidable {
  readonly height: number
  readonly position: Vec3
  readonly sides: Float32Array[]
  readonly top: Float32Array
  readonly bottom: number[]
  readonly prism: Prism

  constructor(position: Vec3Tuple, height: number, heights: readonly [number, number, number, number]) {
    this.height = height
    this.position = new Vec3(-position[1], -position[0], -position[2])

    this.sides = [
      shape([
        [1, 0, -height - heights[0]],
        [1, 0, 0],
        [0, 0, 0],
        [0, 0, -height - heights[3]]
      ], this.position), shape([
        [1, 1, -height - heights[1]],
        [1, 1, 0],
        [1, 0, 0],
        [1, 0, -height - heights[0]]
      ], this.position), shape([
        [1, 1, -height - heights[1]],
        [1, 1, 0],
        [0, 1, 0],
        [0, 1, -height - heights[2]]
      ], this.position), shape([
        [0, 1, -height - heights[2]],
        [0, 1, 0],
        [0, 0, 0],
        [0, 0, -height - heights[3]]
      ], this.position)
    ]

    this.top = shape([
      [0, 0, -height - heights[3]],
      [1, 0, -height - heights[0]],
      [1, 1, -height - heights[1]],
      [0, 1, -height - heights[2]]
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

    this.prism = new Prism(this.position, [
      height + heights[0],
      height + heights[1],
      height + heights[2],
      height + heights[3]
    ])
  }
}
