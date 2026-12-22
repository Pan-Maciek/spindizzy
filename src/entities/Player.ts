import * as THREE from 'three'
import { shape } from '../shape'
import Vec3 from '../math/Vec3'
import Style from '../Style'
import Sphere from '../physics/colliders/Sphere'
import Settings from '../Settings'
import { approach } from '../math/Util'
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
  readonly move: Vec3
  t = 0

  private grounded = false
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
    this.move = new Vec3(0, 0, 0)
    this.createShapes()
  }

  /** Sets movement input in world x/y axes, clamped to unit length. */
  setInput(x: number, y: number): void {
    const length = Math.hypot(x, y)
    if (length > 1) {
      this.move[0] = x / length
      this.move[1] = y / length
    } else {
      this.move[0] = x
      this.move[1] = y
    }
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
  }

  private updateSpin(dt: number): void {
    const direction = (Math.sign(this.velocity[0]) || 1) * ((-Math.sign(this.velocity[1])) || 1)
    const speed = this.velocity.length * Settings.spinSpeed

    if (speed > 0.05) {
      this.t -= speed * direction * dt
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

  private resolveSideCollision(block: Collidable, prevX: number, prevY: number): void {
    const p = this.sphere.p
    const minX = block.position[0] - 0.5
    const maxX = block.position[0] + 0.5
    const minY = block.position[1] - 0.5
    const maxY = block.position[1] + 0.5

    let collided = false

    if (prevX <= minX) {
      p[0] = minX
      if (this.velocity[0] > 0) this.velocity[0] = 0
      collided = true
    } else if (prevX >= maxX) {
      p[0] = maxX
      if (this.velocity[0] < 0) this.velocity[0] = 0
      collided = true
    }

    if (prevY <= minY) {
      p[1] = minY
      if (this.velocity[1] > 0) this.velocity[1] = 0
      collided = true
    } else if (prevY >= maxY) {
      p[1] = maxY
      if (this.velocity[1] < 0) this.velocity[1] = 0
      collided = true
    }

    if (collided) return

    // Already inside the cell (for example after sliding from a seam): use nearest edge.
    const left = p[0] - minX
    const right = maxX - p[0]
    const top = p[1] - minY
    const bottom = maxY - p[1]
    const nearest = Math.min(left, right, top, bottom)

    if (nearest === left) {
      p[0] = minX
      if (this.velocity[0] > 0) this.velocity[0] = 0
    } else if (nearest === right) {
      p[0] = maxX
      if (this.velocity[0] < 0) this.velocity[0] = 0
    } else if (nearest === top) {
      p[1] = minY
      if (this.velocity[1] > 0) this.velocity[1] = 0
    } else {
      p[1] = maxY
      if (this.velocity[1] < 0) this.velocity[1] = 0
    }
  }

  update(map: GameMap | null, dt: number, game: GameContext): void {
    const elements = map?.elements ?? []

    const targetX = this.move[0] * Settings.moveSpeed
    const targetY = this.move[1] * Settings.moveSpeed
    const acceleration = (this.grounded ? Settings.groundAcceleration : Settings.airAcceleration) * dt
    const friction = (this.grounded ? Settings.groundFriction : Settings.airFriction) * dt

    this.velocity[0] = approach(targetX, this.velocity[0], targetX === 0 ? friction : acceleration)
    this.velocity[1] = approach(targetY, this.velocity[1], targetY === 0 ? friction : acceleration)
    this.velocity[2] = Math.min(
      this.velocity[2] + Gravity[2] * Settings.gravity * dt,
      Settings.maxFallSpeed
    )

    const prevX = this.sphere.p[0]
    const prevY = this.sphere.p[1]

    this.sphere.p[0] += this.velocity[0] * dt
    this.sphere.p[1] += this.velocity[1] * dt
    this.sphere.p[2] += this.velocity[2] * dt

    let grounded = false

    for (let i = 0; i < elements.length; i++) {
      const block = elements[i]
      const dx = Math.abs(block.position[0] - this.sphere.p[0])
      const dy = Math.abs(block.position[1] - this.sphere.p[1])

      if (dx > 0.5) continue
      if (dy > 0.5) continue

      const [distance, direction] = block.topPlane.intersect(this.sphere)

      if (direction > 0 && distance < this.sphere.r) {
        const correction = Vec3.scale(block.topPlane.norm, -distance)
        this.sphere.p.add(correction)

        const normalVelocity = this.velocity.dot(block.topPlane.norm)
        if (normalVelocity > 0) {
          this.velocity[0] -= block.topPlane.norm[0] * normalVelocity
          this.velocity[1] -= block.topPlane.norm[1] * normalVelocity
          this.velocity[2] -= block.topPlane.norm[2] * normalVelocity
        }

        if (block.topPlane.norm[2] > 0) grounded = true
        this.lastBlock = block
        this.lastMapN = game.mapN
        this.lastMapE = game.mapE
      }

      if (block.position[2] <= this.sphere.p[2] &&
          block.position[2] + block.height > this.sphere.p[2] + this.sphere.r) {
        this.resolveSideCollision(block, prevX, prevY)
      }
    }

    this.grounded = grounded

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

    if (this.sphere.p[2] > 2.5) {
      this.velocity[0] = 0
      this.velocity[1] = 0
      this.velocity[2] = 0
      this.grounded = false

      if (this.lastBlock) {
        this.sphere.p[0] = this.lastBlock.position[0]
        this.sphere.p[1] = this.lastBlock.position[1]
        this.sphere.p[2] = this.lastBlock.position[2] - this.lastBlock.height + this.sphere.r
        game.setMap(this.lastMapN, this.lastMapE)
      }
    }

    this.updateSpin(dt)
  }
}
