import Settings from '../Settings'
import Vec3 from '../math/Vec3'
import { CONE_HEIGHT, CONE_SLOPE } from './const'
import { createContact, type Contact } from './Prism'
import type { PlacedPrism } from './World'
import type World from './World'

/** Longest distance travelled between two collision passes. */
const MAX_TRAVEL = 0.1
const MAX_ITERATIONS = 16
/** Overlap treated as touching. */
const TOLERANCE = 1e-5

/**
 * The player's rigid body: an upside-down cone standing on its tip.
 *
 * Low obstacles lift the cone along its side, higher ones push it away. A move
 * that can not be resolved is undone, so the body never stays inside a solid.
 */
export default class Body {
  x = 0
  y = 0
  /** Height of the tip; grows upwards. */
  foot = 0
  /** World space velocity, so z grows downwards. */
  readonly velocity = new Vec3(0, 0, 0)
  /** Touching something that carries the body, including the edge of a ledge. */
  grounded = false
  /** The tip itself stands on a surface. */
  onSurface = false

  private solids: PlacedPrism[] = []
  private readonly contact: Contact = createContact()
  private readonly deepest: Contact = createContact()

  /** Teleports the body, raising it until it is clear of all solids. */
  place(world: World, x: number, y: number, foot: number): void {
    this.x = x
    this.y = y
    this.foot = foot
    this.velocity.fill(0)
    this.grounded = false
    this.onSurface = false
    this.solids = world.nearby(x, y)

    // Every pass clears at least one solid.
    for (let i = this.solids.length; i > 0; i--) {
      let support = this.foot
      for (const solid of this.solids) {
        if (this.collide(solid, this.contact)) support = Math.max(support, this.contact.support)
      }
      if (support === this.foot) break
      this.foot = support
    }
  }

  step(world: World, dt: number): void {
    const velocity = this.velocity
    this.grounded = false
    this.onSurface = false

    const slices = Math.max(1, Math.ceil(velocity.length * dt / MAX_TRAVEL))
    const sliceDt = dt / slices
    for (let i = 0; i < slices; i++) {
      this.solids = world.nearby(this.x, this.y)
      this.advance(sliceDt)
    }
  }

  private advance(dt: number): void {
    const { x, y, foot, velocity } = this
    const nextX = x + velocity[0] * dt
    const nextY = y + velocity[1] * dt
    const nextFoot = foot - velocity[2] * dt

    const [velocityX, velocityY, velocityZ] = velocity

    if (this.tryMove(nextX, nextY, nextFoot, dt)) return

    // Wedged, for example under a low ceiling: bounce back along the blocked
    // axis. Failed attempts may have changed the velocity, so start from the original.
    const bounceX = velocityX - this.impactImpulse(velocityX)
    const bounceY = velocityY - this.impactImpulse(velocityY)

    velocity.copy([velocityX, bounceY, velocityZ])
    if (this.tryMove(nextX, y, nextFoot, dt)) return

    velocity.copy([bounceX, velocityY, velocityZ])
    if (this.tryMove(x, nextY, nextFoot, dt)) return

    velocity.copy([bounceX, bounceY, velocityZ])
    if (this.tryMove(x, y, nextFoot, dt)) return

    velocity.copy([bounceX, bounceY, 0])
    this.x = x
    this.y = y
    this.foot = foot
    this.grounded = true
  }

  /** Moves the body and resolves its contacts. Returns false if it is still inside a solid. */
  private tryMove(x: number, y: number, foot: number, dt: number): boolean {
    this.x = x
    this.y = y
    this.foot = foot

    for (let i = 0; i < MAX_ITERATIONS; i++) {
      const lifted = this.resolveGround(i === 0 ? dt : 0)
      const pushed = this.resolveWalls()
      if (!lifted && !pushed) return true
    }
    return !this.isStuck()
  }

  private collide({ prism, offsetX, offsetY }: PlacedPrism, out: Contact): boolean {
    return prism.collide(
      this.x - offsetX - prism.x + 0.5,
      this.y - offsetY - prism.y + 0.5,
      this.foot,
      out
    )
  }

  private isStep(contact: Contact): boolean {
    return contact.top - this.foot <= Settings.stepHeight
  }

  /** Lifts the body onto the highest surface low enough to roll over. */
  private resolveGround(dt: number): boolean {
    const contact = this.contact
    const velocity = this.velocity
    let support = this.foot
    let slopeX = 0
    let slopeY = 0
    let onLedge = false

    for (const solid of this.solids) {
      if (!this.collide(solid, contact) || !this.isStep(contact) || contact.support <= support) continue

      support = contact.support
      onLedge = contact.distance > 0
      if (onLedge) {
        slopeX = contact.normalX
        slopeY = contact.normalY
      } else {
        const { prism, offsetX, offsetY } = solid
        const u = this.x - offsetX - prism.x + 0.5
        const v = this.y - offsetY - prism.y + 0.5
        slopeX = prism.slopeU(u, v)
        slopeY = prism.slopeV(u, v)
      }
    }

    if (support - this.foot <= TOLERANCE) return false
    this.foot = support
    this.grounded = true

    if (onLedge) {
      // Rolling over a ledge keeps its speed, but resting against one slides off.
      const slide = Settings.gravity * CONE_SLOPE / (1 + CONE_SLOPE * CONE_SLOPE) * dt
      velocity[0] += slopeX * slide
      velocity[1] += slopeY * slide
      velocity[2] = Math.min(velocity[2], 0)
      return true
    }

    this.onSurface = true

    // Remove the velocity going into the surface; (slopeX, slopeY, 1) points into it.
    const into = velocity[0] * slopeX + velocity[1] * slopeY + velocity[2]
    if (into > 0) {
      const scale = into / (slopeX * slopeX + slopeY * slopeY + 1)
      velocity[0] -= slopeX * scale
      velocity[1] -= slopeY * scale
      velocity[2] -= scale
    }
    return true
  }

  /** Pushes the body out of the wall it is deepest in. */
  private resolveWalls(): boolean {
    const contact = this.contact
    const deepest = this.deepest
    const velocity = this.velocity
    let depth = TOLERANCE

    for (const solid of this.solids) {
      if (!this.collide(solid, contact) || this.isStep(contact) || contact.distance === 0) continue

      // Radius of the cone at the height of the touched point.
      const reach = Math.min(contact.top - this.foot, CONE_HEIGHT) / CONE_SLOPE
      const contactDepth = reach - contact.distance
      if (contactDepth > depth) {
        depth = contactDepth
        Object.assign(deepest, contact)
      }
    }

    if (depth === TOLERANCE) return false

    const { normalX, normalY } = deepest
    this.x += normalX * depth
    this.y += normalY * depth

    const normalVelocity = velocity[0] * normalX + velocity[1] * normalY
    if (normalVelocity < 0) {
      // Only the part going into the wall is reflected; speed along it is kept.
      const impulse = this.impactImpulse(normalVelocity)
      velocity[0] -= normalX * impulse
      velocity[1] -= normalY * impulse
    }
    return true
  }

  /** Velocity change, along the impact direction, of hitting an immovable wall. */
  private impactImpulse(speed: number): number {
    const restitution = Math.abs(speed) < Settings.minBounceSpeed ? 0 : Settings.wallRestitution
    return (1 + restitution) * speed
  }

  /** True when the body overlaps any solid by more than a rounding error. */
  private isStuck(): boolean {
    return this.solids.some(solid =>
      this.collide(solid, this.contact) &&
      this.contact.support - this.foot > TOLERANCE * 10
    )
  }
}
