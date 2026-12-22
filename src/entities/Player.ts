import * as THREE from 'three'
import { shape } from '../shape'
import Vec3 from '../math/Vec3'
import Style from '../Style'
import Sphere from '../physics/colliders/Sphere'
import Settings from '../Settings'
import { approach, side } from '../math/Util'
import { Gravity } from '../physics/const'
import {
  createGeometry,
  createLineLoop,
  createLineMaterial,
  createMesh,
  createMeshMaterial,
  updateGeometryPositions
} from '../rendering'
import type GameMap from '../GameMap'
import type { Collidable, GameContext, Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing

export default class Player {
  readonly sphere: Sphere
  velocity: Vec3
  readonly style: Style
  readonly targetVelocity: Vec3
  readonly move: Vec3
  t = 0

  private lastBlock: Collidable | null = null
  private lastMapN = 0
  private lastMapE = 0

  private top!: Float32Array
  private sides!: Float32Array[]
  private group!: THREE.Group
  private topGeometry!: THREE.BufferGeometry
  private sideGeometries: THREE.BufferGeometry[] = []

  constructor(position: Vec3Tuple) {
    this.sphere = new Sphere(new Vec3(-position[1], -position[0], -position[2]), 0.5)
    this.velocity = new Vec3(0, 0, 0)
    this.style = new Style({
      top: {
        fill: [255, 255, 255],
        stroke: [0, 0, 0]
      },
      sides: {
        fill: [64, 21, 207],
        stroke: [0, 0, 0]
      }
    })
    this.targetVelocity = new Vec3(0, 0, 0)
    this.move = new Vec3(0, 0, 0)
    this.createShapes()
  }

  createShapes(): void {
    const corners: Vec3Tuple[] = []
    let t = this.t

    for (let i = 0; i < 4; i++) {
      corners.push([Math.cos(t) * 0.4, Math.sin(t) * 0.4, -1.1])
      t += Math.PI / 2
    }

    this.top = shape(corners)

    this.sides = []
    t = this.t

    for (let i = 0; i < 4; i++) {
      const start: Vec3Tuple = [Math.cos(t) * 0.4, Math.sin(t) * 0.4, -1.1]
      t += Math.PI / 2
      const end: Vec3Tuple = [Math.cos(t) * 0.4, Math.sin(t) * 0.4, -1.1]
      this.sides.push(shape([start, [0.5, 0.5, -0.9], end]))
    }

    const direction = (Math.sign(this.velocity[0]) || 1) * ((-Math.sign(this.velocity[1])) || 1)
    const speed = Math.floor(this.velocity.length * 100) / 75

    if (speed > 0.02) {
      this.t -= speed * direction
    }
  }

  createRenderable(nextOrder: () => number): THREE.Group {
    const group = new THREE.Group()
    this.group = group
    this.createShapes()

    this.topGeometry = createGeometry(this.top)
    group.add(
      createMesh(this.topGeometry, createMeshMaterial(this.style.top.fill), nextOrder()),
      createLineLoop(this.topGeometry, createLineMaterial(this.style.top.stroke), nextOrder())
    )

    this.sideGeometries = []
    for (let i = 0; i < 4; i++) {
      const geometry = createGeometry(this.sides[i])
      this.sideGeometries.push(geometry)
      group.add(
        createMesh(geometry, createMeshMaterial(this.style.sides.fill), nextOrder()),
        createLineLoop(geometry, createLineMaterial(this.style.sides.stroke), nextOrder())
      )
    }

    this.syncRenderTransform()
    return group
  }

  draw(): void {
    this.createShapes()

    updateGeometryPositions(this.topGeometry, this.top)
    for (let i = 0; i < 4; i++) {
      updateGeometryPositions(this.sideGeometries[i], this.sides[i])
    }

    this.syncRenderTransform()
  }

  private syncRenderTransform(): void {
    this.group.position.set(this.sphere.p[0] * s, this.sphere.p[1] * s, this.sphere.p[2])
  }

  update(map: GameMap | null, dt: number, game: GameContext): void {
    this.sphere.p.add(this.velocity)
    const temp: [number, number, number] = [0, 0, 0]
    const elements = map?.elements ?? []

    for (let i = 0; i < elements.length; i++) {
      const block = elements[i]
      const dx = Math.abs(block.position[0] - this.sphere.p[0])
      const dy = Math.abs(block.position[1] - this.sphere.p[1])

      if (dx > 0.5) continue
      if (dy > 0.5) continue

      const topData = block.topPlane.intersect(this.sphere)

      if (topData[1] > 0 && topData[0] < this.sphere.r) {
        const v = Vec3.scale(block.topPlane.norm, -topData[0])

        this.sphere.p.add(v)
        temp[0] -= block.topPlane.norm[0]
        temp[1] -= block.topPlane.norm[1]
        temp[2] -= block.topPlane.norm[2]
        this.lastBlock = block
        this.lastMapN = game.mapN
        this.lastMapE = game.mapE
      }

      if (block.position[2] <= this.sphere.p[2] &&
          block.position[2] + block.height > this.sphere.p[2] + this.sphere.r) {
        const vel = Vec3.reflect(this.velocity, side(block.position, this.sphere.p), 0.9)
        this.sphere.p.sub(this.velocity)
        this.velocity = vel
      }
    }

    // changing maps
    if (this.sphere.p[0] < -4.5) {
      game.mapN += 1
      this.sphere.p[0] = 3.5
      game.setMap(game.mapN, game.mapE)
    } else if (this.sphere.p[0] > 3.5) {
      game.mapN -= 1
      this.sphere.p[0] = -4.5
      game.setMap(game.mapN, game.mapE)
    }
    if (this.sphere.p[1] < -4.5) {
      game.mapE -= 1
      this.sphere.p[1] = 3.5
      game.setMap(game.mapN, game.mapE)
    } else if (this.sphere.p[1] > 3.5) {
      game.mapE += 1
      this.sphere.p[1] = -4.5
      game.setMap(game.mapN, game.mapE)
    }

    this.velocity[0] =
      approach(this.targetVelocity[0] + this.move[0] + Gravity[0] + temp[0], this.velocity[0], dt / 5)
    this.velocity[1] =
      approach(this.targetVelocity[1] + this.move[1] + Gravity[1] + temp[1], this.velocity[1], dt / 5)
    this.velocity[2] =
      approach(this.targetVelocity[2] + this.move[2] + Gravity[2] + temp[2], this.velocity[2], dt / 3)

    if (this.sphere.p[2] > 2.5) {
      this.velocity[0] = 0
      this.velocity[1] = 0
      this.velocity[2] = 0

      this.move[0] = 0
      this.move[1] = 0
      this.move[2] = 0

      if (this.lastBlock) {
        this.sphere.p[0] = this.lastBlock.position[0]
        this.sphere.p[1] = this.lastBlock.position[1]
        this.sphere.p[2] = this.lastBlock.position[2] - this.lastBlock.height + this.sphere.r
        game.setMap(this.lastMapN, this.lastMapE)
      }
    }
  }
}
