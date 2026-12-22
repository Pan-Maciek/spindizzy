import Vec3 from '../../math/Vec3'
import type { Vec3Like } from '../../math/Vec3'
import type Sphere from './Sphere'

export default class Plane {
  readonly norm: Vec3
  readonly p: Vec3

  /**
   * NOTE: Points must not be collinear!
   *
   * @param A point at plane
   * @param B point at plane
   * @param C point at plane
   */
  constructor(A: Vec3Like, B: Vec3Like, C: Vec3Like) {
    const v1 = Vec3.sub(B, A)
    const v2 = Vec3.sub(C, A)

    this.norm = Vec3.cross(v1, v2).normalize()
    this.p = A instanceof Vec3 ? A : new Vec3(A[0], A[1], A[2])
  }

  intersect(sphere: Sphere): [number, number] {
    const v = Vec3.sub(sphere.p, this.p)
    const distance = this.norm.dot(v) - sphere.r
    return [Math.abs(distance), Math.sign(distance)]
  }
}
