import * as THREE from 'three'
import { shape } from '../shape'
import Vec3 from '../math/Vec3'
import Sphere from '../physics/colliders/Sphere'
import Settings from '../Settings'
import Color from '../Color'
import Resources from '../Resources'
import {
  createGeometry,
  createLineLoop,
  createLineMaterial,
  createMesh,
  createMeshMaterial
} from '../rendering'
import type { GameContext, Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing
const BLACK = new Color(0, 0, 0)

export default class Diamond {
  readonly sphere: Sphere
  readonly sides: Float32Array[]
  collected = false

  private readonly hueOffset: number
  private group: THREE.Group | null = null
  private readonly sideMaterials: THREE.MeshBasicMaterial[] = []

  constructor(position: Vec3Tuple) {
    this.sphere = new Sphere(new Vec3(-position[1], -position[0], -position[2]), 0.8)
    this.hueOffset = (Math.abs(position[0] * 37 + position[1] * 23 + position[2] * 11) % 97) / 97

    this.sides = [
      shape([
        [0.5, 0, -0.5],
        [0, 0, 0],
        [0, -0.5, -0.5]
      ]),
      shape([
        [0, 0.5, -0.5],
        [0, 0, 0],
        [0.5, 0, -0.5]
      ]),
      shape([
        [-0.5, 0, -0.5],
        [0, 0, 0],
        [0, 0.5, -0.5]
      ]),
      shape([
        [0, -0.5, -0.5],
        [0, 0, 0],
        [-0.5, 0, -0.5]
      ]),
      shape([
        [0.5, 0, -0.5],
        [0, 0, -0.9],
        [0, -0.5, -0.5]
      ]),
      shape([
        [0, 0.5, -0.5],
        [0, 0, -0.9],
        [0.5, 0, -0.5]
      ]),
      shape([
        [-0.5, 0, -0.5],
        [0, 0, -0.9],
        [0, 0.5, -0.5]
      ]),
      shape([
        [0, -0.5, -0.5],
        [0, 0, -0.9],
        [-0.5, 0, -0.5]
      ])
    ]
  }

  private facetColor(index: number, time: number): Color {
    const hue = this.hueOffset + index / this.sides.length + time * 0.07
    const brightness = 0.82 + 0.18 * Math.sin(time * 2.5 + index * 0.9)
    return Color.fromHSV(hue, 0.78, brightness)
  }

  createRenderable(nextOrder: () => number): THREE.Group {
    const group = new THREE.Group()
    const blackLineMaterial = createLineMaterial(BLACK)
    this.group = group

    for (let i = 0; i < this.sides.length; i++) {
      const geometry = createGeometry(this.sides[i])
      const material = createMeshMaterial(this.facetColor(i, 0))
      const mesh = createMesh(geometry, material, nextOrder())
      const outline = createLineLoop(this.sides[i], blackLineMaterial, nextOrder())
      group.add(mesh, outline)
      this.sideMaterials.push(material)
    }

    group.position.set(this.sphere.p[0] * s, this.sphere.p[1] * s, this.sphere.p[2])
    return group
  }

  draw(time: number): void {
    if (!this.group) return

    if (this.collected) {
      this.group.visible = false
      return
    }

    this.group.visible = true
    this.group.position.set(this.sphere.p[0] * s, this.sphere.p[1] * s, this.sphere.p[2])

    for (let i = 0; i < this.sideMaterials.length; i++) {
      const color = this.facetColor(i, time)
      this.sideMaterials[i].color.setRGB(color[0], color[1], color[2], THREE.LinearSRGBColorSpace)
    }
  }

  update(game: GameContext, _dt: number): void {
    if (
      !this.collected &&
      this.sphere.p.distanceTo(game.player.sphere.p) < 0.75 &&
      Math.abs(game.player.sphere.p[2] - this.sphere.p[2]) > 0.1
    ) {
      this.collected = true
      const sound = Resources.sounds.diamond
      if (sound) void sound.play().catch(() => {})
    }
  }
}
