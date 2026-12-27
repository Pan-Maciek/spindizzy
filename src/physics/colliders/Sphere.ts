import Vec3 from '../../math/Vec3'
import type { Vec3Like } from '../../math/Vec3'

export default class Sphere {
  readonly p: Vec3
  readonly r: number

  /** @param p center of Sphere @param r radius */
  constructor(p: Vec3Like, r: number) {
    this.p = p instanceof Vec3 ? p : new Vec3(p[0], p[1], p[2])
    this.r = r
  }
}
