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

  /** Returns the plane's z height at the given x/y position. */
  heightAt(x: number, y: number): number {
    if (Math.abs(this.norm[2]) < 1e-6) return this.p[2]
    return this.p[2] - (
      this.norm[0] * (x - this.p[0]) + this.norm[1] * (y - this.p[1])
    ) / this.norm[2]
  }

  signedDistanceToSphere(sphere: Sphere): number {
    return this.norm[0] * (sphere.p[0] - this.p[0]) +
      this.norm[1] * (sphere.p[1] - this.p[1]) +
      this.norm[2] * (sphere.p[2] - this.p[2]) - sphere.r
  }

  intersect(sphere: Sphere): [number, number] {
    const distance = this.signedDistanceToSphere(sphere)
    return [Math.abs(distance), Math.sign(distance)]
  }
}
