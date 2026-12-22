import * as THREE from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { shape } from '../shape'
import Vec3 from '../math/Vec3'
import Style from '../Style'
import Sphere from '../physics/colliders/Sphere'
import Settings from '../Settings'
import { Gravity } from '../physics/const'
import {
  createGeometry,
  createLineLoop,
  createLineMaterial,
  createMesh,
  createMeshMaterial,
  updateGeometryPositions,
  updateLineLoop
} from '../rendering'
import type GameMap from '../GameMap'
import type { Collidable, GameContext, Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing
const WALL_STEP_TOLERANCE = 0.36
const INSIDE_WALL_TOLERANCE = 0.25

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
  private topOutline!: LineSegments2
  private sideOutlines: LineSegments2[] = []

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
    const topMesh = createMesh(this.topGeometry, createMeshMaterial(this.style.top.fill), nextOrder())
    this.topOutline = createLineLoop(this.top, createLineMaterial(this.style.top.stroke), nextOrder())
    group.add(topMesh, this.topOutline)

    this.sideGeometries = []
    this.sideOutlines = []
    for (let i = 0; i < 4; i++) {
      const geometry = createGeometry(this.sides[i])
      this.sideGeometries.push(geometry)
      const outline = createLineLoop(this.sides[i], createLineMaterial(this.style.sides.stroke), nextOrder())
      this.sideOutlines.push(outline)
      group.add(
        createMesh(geometry, createMeshMaterial(this.style.sides.fill), nextOrder()),
        outline
      )
    }

    this.syncRenderTransform()
    return group
  }

  draw(): void {
    this.createShapes()

    updateGeometryPositions(this.topGeometry, this.top)
    updateLineLoop(this.topOutline, this.top)
    for (let i = 0; i < 4; i++) {
      updateGeometryPositions(this.sideGeometries[i], this.sides[i])
      updateLineLoop(this.sideOutlines[i], this.sides[i])
    }

    this.syncRenderTransform()
  }

  private syncRenderTransform(): void {
    this.group.position.set(this.sphere.p[0] * s, this.sphere.p[1] * s, this.sphere.p[2])
  }

  private applyMovementInput(dt: number): void {
    const inputLength = Math.hypot(this.move[0], this.move[1])

    if (inputLength > 0.001) {
      const dirX = this.move[0] / inputLength
      const dirY = this.move[1] / inputLength
      const targetSpeed = Settings.moveSpeed * inputLength
      const acceleration = (this.grounded ? Settings.groundAcceleration : Settings.airAcceleration) * dt

      const forward = this.velocity[0] * dirX + this.velocity[1] * dirY
      if (forward < targetSpeed) {
        const add = Math.min(acceleration, targetSpeed - forward)
        this.velocity[0] += dirX * add
        this.velocity[1] += dirY * add
      }

      // Redirect sideways momentum without killing forward speed.
      const forwardAfter = this.velocity[0] * dirX + this.velocity[1] * dirY
      const lateralX = this.velocity[0] - dirX * forwardAfter
      const lateralY = this.velocity[1] - dirY * forwardAfter
      const lateralSpeed = Math.hypot(lateralX, lateralY)
      if (lateralSpeed > 0) {
        const steer = Math.min(lateralSpeed, acceleration)
        this.velocity[0] -= (lateralX / lateralSpeed) * steer
        this.velocity[1] -= (lateralY / lateralSpeed) * steer
      }
    } else {
      const dragRate = this.grounded ? Settings.groundDrag : Settings.airDrag
      const damping = Math.exp(-dragRate * dt)
      this.velocity[0] *= damping
      this.velocity[1] *= damping

      if (Math.hypot(this.velocity[0], this.velocity[1]) < 0.02) {
        this.velocity[0] = 0
        this.velocity[1] = 0
      }
    }
  }

  private resolveWallCollision(block: Collidable, closestX: number, closestY: number): boolean {
    const p = this.sphere.p
    const radius = Settings.wallRadius
    const deltaX = p[0] - closestX
    const deltaY = p[1] - closestY
    const distanceSq = deltaX * deltaX + deltaY * deltaY

    if (distanceSq >= radius * radius) return false

    let normalX: number
    let normalY: number
    let push: number

    if (distanceSq > 1e-8) {
      const distance = Math.sqrt(distanceSq)
      normalX = deltaX / distance
      normalY = deltaY / distance
      push = radius - distance
    } else {
      // Center is inside the cell: push out through the nearest edge.
      const minX = block.position[0] - 0.5
      const maxX = block.position[0] + 0.5
      const minY = block.position[1] - 0.5
      const maxY = block.position[1] + 0.5
      const left = p[0] - minX
      const right = maxX - p[0]
      const top = p[1] - minY
      const bottom = maxY - p[1]
      const nearest = Math.min(left, right, top, bottom)

      if (nearest === left) {
        normalX = -1
        normalY = 0
        push = left + radius
      } else if (nearest === right) {
        normalX = 1
        normalY = 0
        push = right + radius
      } else if (nearest === top) {
        normalX = 0
        normalY = -1
        push = top + radius
      } else {
        normalX = 0
        normalY = 1
        push = bottom + radius
      }
    }

    const normalVelocity = this.velocity[0] * normalX + this.velocity[1] * normalY
    // Moving away (for example rolling off a ledge) should not cause a side pop.
    if (normalVelocity > 0.01) return false

    p[0] += normalX * push
    p[1] += normalY * push

    if (normalVelocity < 0) {
      const impulse = -(1 + Settings.wallRestitution) * normalVelocity
      this.velocity[0] += normalX * impulse
      this.velocity[1] += normalY * impulse
    }

    return true
  }

  private resolveTopCollision(block: Collidable): boolean {
    const p = this.sphere.p

    if (Math.abs(block.position[0] - p[0]) > 0.5 ||
        Math.abs(block.position[1] - p[1]) > 0.5) {
      return false
    }

    const distance = block.topPlane.signedDistanceToSphere(this.sphere)
    if (distance <= 0 || distance >= this.sphere.r) return false

    const norm = block.topPlane.norm
    p[0] -= norm[0] * distance
    p[1] -= norm[1] * distance
    p[2] -= norm[2] * distance

    const normalVelocity = this.velocity.dot(norm)
    if (normalVelocity > 0) {
      this.velocity[0] -= norm[0] * normalVelocity
      this.velocity[1] -= norm[1] * normalVelocity
      this.velocity[2] -= norm[2] * normalVelocity
    }

    return true
  }

  private resolveCollisions(map: GameMap | null, game: GameContext): boolean {
    let grounded = false

    for (let iteration = 0; iteration < 3; iteration++) {
      const blocks = map ? map.getNearbyElements(this.sphere.p[0], this.sphere.p[1]) : []
      let resolvedAny = false

      for (const block of blocks) {
        const minX = block.position[0] - 0.5
        const maxX = block.position[0] + 0.5
        const minY = block.position[1] - 0.5
        const maxY = block.position[1] + 0.5
        const centerInside = this.sphere.p[0] > minX && this.sphere.p[0] < maxX &&
          this.sphere.p[1] > minY && this.sphere.p[1] < maxY
        const closestX = Math.max(minX, Math.min(maxX, this.sphere.p[0]))
        const closestY = Math.max(minY, Math.min(maxY, this.sphere.p[1]))

        const topZ = block.topPlane.heightAt(closestX, closestY)
        const playerTop = this.sphere.p[2] - this.sphere.r
        const isWall = (
          (centerInside
            ? topZ < playerTop - INSIDE_WALL_TOLERANCE
            : topZ < playerTop - WALL_STEP_TOLERANCE) &&
          block.position[2] > playerTop + 0.01
        )

        if (isWall) {
          if (this.resolveWallCollision(block, closestX, closestY)) {
            resolvedAny = true
          }
        } else if (this.resolveTopCollision(block)) {
          grounded = true
          this.lastBlock = block
          this.lastMapN = game.mapN
          this.lastMapE = game.mapE
          resolvedAny = true
        }
      }

      if (!resolvedAny) break
    }

    return grounded
  }

  update(map: GameMap | null, dt: number, game: GameContext): void {
    this.applyMovementInput(dt)

    this.velocity[2] = Math.min(
      this.velocity[2] + Gravity[2] * Settings.gravity * dt,
      Settings.maxFallSpeed
    )

    this.sphere.p[0] += this.velocity[0] * dt
    this.sphere.p[1] += this.velocity[1] * dt
    this.sphere.p[2] += this.velocity[2] * dt

    const grounded = this.resolveCollisions(map, game)
    this.grounded = grounded

    const horizontalSpeed = Math.hypot(this.velocity[0], this.velocity[1])
    if (horizontalSpeed > 12) {
      const scale = 12 / horizontalSpeed
      this.velocity[0] *= scale
      this.velocity[1] *= scale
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
