import type { Vec3Like } from '../math/Vec3'
import { CONE_HEIGHT, CONE_SLOPE } from './const'

/** Result of testing the player's cone against one prism. Reused between queries. */
export interface Contact {
  /** Lowest tip height at which the cone, kept at this x/y, rests on the prism. */
  support: number
  /** Height of the touched point of the prism's top. */
  top: number
  /** Horizontal distance from the cone axis to the touched point; 0 when above/inside the cell. */
  distance: number
  /** Horizontal unit vector from the touched point to the axis (0, 0 when inside the cell). */
  normalX: number
  normalY: number
}

export const createContact = (): Contact =>
  ({ support: 0, top: 0, distance: 0, normalX: 0, normalY: 0 })

/**
 * A 1x1 column with a flat base and a top made of the same two triangles that
 * are rendered. Heights grow upwards here, unlike world z.
 */
export default class Prism {
  readonly x: number
  readonly y: number
  readonly base: number
  /** Top heights at the (0,0), (1,0), (1,1) and (0,1) cell corners. */
  private readonly h00: number
  private readonly h10: number
  private readonly h11: number
  private readonly h01: number

  /** @param heights corner heights above the base, in Slide order: (1,0), (1,1), (0,1), (0,0) */
  constructor(position: Vec3Like, heights: readonly [number, number, number, number]) {
    this.x = position[0]
    this.y = position[1]
    this.base = -position[2]
    this.h10 = this.base + heights[0]
    this.h11 = this.base + heights[1]
    this.h01 = this.base + heights[2]
    this.h00 = this.base + heights[3]
  }

  /** Height of the top surface at cell coordinates u, v in 0..1. */
  topAt(u: number, v: number): number {
    return this.h00 + this.slopeU(u, v) * u + this.slopeV(u, v) * v
  }

  /** The rendered quad is split along the (0,0)-(1,1) diagonal. */
  slopeU(u: number, v: number): number {
    return u >= v ? this.h10 - this.h00 : this.h11 - this.h01
  }

  slopeV(u: number, v: number): number {
    return u >= v ? this.h11 - this.h10 : this.h01 - this.h00
  }

  /**
   * Tests an upside-down cone with its tip at `foot`, on the axis given in cell
   * coordinates. Returns false when they do not overlap.
   */
  collide(u: number, v: number, foot: number, out: Contact): boolean {
    const head = foot + CONE_HEIGHT
    if (this.base >= head) return false

    const outsideU = u < 0 || u > 1
    const outsideV = v < 0 || v > 1

    if (!outsideU && !outsideV) {
      out.top = out.support = this.topAt(u, v)
      out.distance = out.normalX = out.normalY = 0
      return out.support > foot
    }

    // Tops are never steeper than the cone, so the first touch is always on an
    // edge that faces the axis.
    out.support = -Infinity
    if (outsideU) {
      const edge = u < 0 ? 0 : 1
      const start = edge === 0 ? this.h00 : this.h10
      const end = edge === 0 ? this.h01 : this.h11
      this.collideEdge(u - edge, v, start, end, head, false, out)
    }
    if (outsideV) {
      const edge = v < 0 ? 0 : 1
      const start = edge === 0 ? this.h00 : this.h01
      const end = edge === 0 ? this.h10 : this.h11
      this.collideEdge(v - edge, u, start, end, head, true, out)
    }
    return out.support > foot
  }

  /**
   * Finds the edge point the cone rests on, i.e. the maximum over t in 0..1 of
   * min(height(t), head) - CONE_SLOPE * distance(t).
   *
   * @param across signed distance from the edge line to the axis
   * @param along axis position along the edge
   */
  private collideEdge(
    across: number,
    along: number,
    start: number,
    end: number,
    head: number,
    alongX: boolean,
    out: Contact
  ): void {
    const slope = end - start
    const nearest = Math.max(0, Math.min(1, along))
    let t = nearest

    if (slope !== 0 && start + slope * nearest < head) {
      // Higher points further along a sloped edge touch before the nearest one.
      const shift = slope * Math.abs(across) / Math.sqrt(CONE_SLOPE * CONE_SLOPE - slope * slope)
      t = Math.max(0, Math.min(1, along + shift))
      // Nothing above the player's head can be touched.
      if (start + slope * t > head) t = (head - start) / slope
    }

    const top = start + slope * t
    const offset = along - t
    const distance = Math.hypot(across, offset)
    const support = Math.min(top, head) - CONE_SLOPE * distance
    if (support <= out.support) return

    out.support = support
    out.top = top
    out.distance = distance
    out.normalX = (alongX ? offset : across) / distance
    out.normalY = (alongX ? across : offset) / distance
  }
}
