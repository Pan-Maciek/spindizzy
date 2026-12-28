import * as THREE from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { shape } from '../shape'
import Vec3 from '../math/Vec3'
import Style from '../Style'
import Sphere from '../physics/colliders/Sphere'
import Settings from '../Settings'
import Body from '../physics/Body'
import World from '../physics/World'
import { CONE_HEIGHT, CONE_RADIUS, MAP_MAX, MAP_MIN, MAP_SIZE } from '../physics/const'
import {
  createGeometry,
  createLineLoop,
  createLineMaterial,
  createMesh,
  createMeshMaterial,
  updateGeometryPositions,
  updateLineLoop
} from '../rendering'
import type { GameContext, Vec3Tuple } from '../types'

const s = 1 + Settings.blocksSpacing
/** Falling below this height puts the player back on the last touched block. */
const RESPAWN_HEIGHT = -2

export default class Player {
  /** Bounds used for pickups and rendering; follows the body. */
  readonly sphere: Sphere
  readonly body = new Body()
  readonly style: Style
  readonly move: Vec3
  t = 0

  private safe = { x: 0, y: 0, foot: 0, mapN: 0, mapE: 0 }

  /** Top face followed by the four sides. */
  private shapes!: Float32Array[]
  private group!: THREE.Group
  private faces: { geometry: THREE.BufferGeometry; outline: LineSegments2 }[] = []
  private drawnT = 0

  constructor(position: Vec3Tuple) {
    this.sphere = new Sphere(new Vec3(-position[1], -position[0], -position[2]), 0.5)
    this.body.x = this.sphere.p[0]
    this.body.y = this.sphere.p[1]
    this.body.foot = this.sphere.r - this.sphere.p[2]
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

  get velocity(): Vec3 {
    return this.body.velocity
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
    // The tip touches the ground, drawn at z = -foot (z grows downwards).
    const tipZ = -this.sphere.r
    const topZ = tipZ - CONE_HEIGHT
    let t = this.t

    for (let i = 0; i < 4; i++) {
      corners.push([Math.cos(t) * CONE_RADIUS, Math.sin(t) * CONE_RADIUS, topZ])
      t += Math.PI / 2
    }

    this.shapes = [shape(corners)]
    for (let i = 0; i < 4; i++) {
      this.shapes.push(shape([corners[i], [0, 0, tipZ], corners[(i + 1) % 4]]))
    }
    this.drawnT = this.t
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

    this.faces = this.shapes.map((points, i) => {
      const style = i === 0 ? this.style.top : this.style.sides
      const geometry = createGeometry(points)
      const mesh = createMesh(geometry, createMeshMaterial(style.fill), nextOrder())
      const outline = createLineLoop(points, createLineMaterial(style.stroke), nextOrder())
      group.add(mesh, outline)
      return { geometry, outline }
    })

    this.syncRenderTransform()
    return group
  }

  draw(): void {
    if (this.t !== this.drawnT) {
      this.createShapes()
      this.faces.forEach(({ geometry, outline }, i) => {
        updateGeometryPositions(geometry, this.shapes[i])
        updateLineLoop(outline, this.shapes[i])
      })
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
      const acceleration = (this.body.grounded ? Settings.groundAcceleration : Settings.airAcceleration) * dt

      let forward = this.velocity[0] * dirX + this.velocity[1] * dirY
      if (forward < targetSpeed) {
        const add = Math.min(acceleration, targetSpeed - forward)
        this.velocity[0] += dirX * add
        this.velocity[1] += dirY * add
        forward += add
      }

      // Redirect sideways momentum without killing forward speed.
      const lateralX = this.velocity[0] - dirX * forward
      const lateralY = this.velocity[1] - dirY * forward
      const lateralSpeed = Math.hypot(lateralX, lateralY)
      if (lateralSpeed > 0) {
        const steer = Math.min(lateralSpeed, acceleration)
        this.velocity[0] -= (lateralX / lateralSpeed) * steer
        this.velocity[1] -= (lateralY / lateralSpeed) * steer
      }
    } else {
      const dragRate = this.body.grounded ? Settings.groundDrag : Settings.airDrag
      const damping = Math.exp(-dragRate * dt)
      this.velocity[0] *= damping
      this.velocity[1] *= damping

      if (Math.hypot(this.velocity[0], this.velocity[1]) < 0.02) {
        this.velocity[0] = 0
        this.velocity[1] = 0
      }
    }
  }

  /** Puts the player at its current position, on top of anything already there. */
  spawn(game: GameContext): void {
    this.body.place(this.worldFor(game), this.body.x, this.body.y, this.body.foot)
    this.syncSphere()
  }

  private worldFor(game: GameContext): World {
    return new World(game.mapN, game.mapE, (n, e) => game.getMap(n, e))
  }

  private syncSphere(): void {
    const { x, y, foot } = this.body
    this.sphere.p[0] = x
    this.sphere.p[1] = y
    this.sphere.p[2] = this.sphere.r - foot
  }

  update(dt: number, game: GameContext): void {
    const body = this.body
    const velocity = this.velocity
    this.applyMovementInput(dt)

    const horizontalSpeed = Math.hypot(velocity[0], velocity[1])
    if (horizontalSpeed > Settings.maxSpeed) {
      const scale = Settings.maxSpeed / horizontalSpeed
      velocity[0] *= scale
      velocity[1] *= scale
    }
    velocity[2] = Math.min(velocity[2] + Settings.gravity * dt, Settings.maxFallSpeed)

    body.step(this.worldFor(game), dt)
    this.changeMap(game)

    if (body.onSurface) {
      this.safe = {
        x: Math.round(body.x),
        y: Math.round(body.y),
        foot: body.foot,
        mapN: game.mapN,
        mapE: game.mapE
      }
    } else if (body.foot < RESPAWN_HEIGHT) {
      const { x, y, foot, mapN, mapE } = this.safe
      game.setMap(mapN, mapE)
      body.place(this.worldFor(game), x, y, foot)
    }

    this.syncSphere()
    this.updateSpin(dt)
  }

  /** Moves to the neighbouring map after crossing the border of the current one. */
  private changeMap(game: GameContext): void {
    const body = this.body
    const stepX = body.x < MAP_MIN - 0.5 ? -1 : body.x > MAP_MAX + 0.5 ? 1 : 0
    const stepY = body.y < MAP_MIN - 0.5 ? -1 : body.y > MAP_MAX + 0.5 ? 1 : 0
    if (stepX === 0 && stepY === 0) return

    // Both maps share one coordinate grid, so this does not move the player in the world.
    body.x -= stepX * MAP_SIZE
    body.y -= stepY * MAP_SIZE
    game.setMap(game.mapN - stepX, game.mapE + stepY)
  }
}
