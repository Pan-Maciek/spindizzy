export type Vec3Like = ArrayLike<number>

/** Class representing a 3d vector. */
export default class Vec3 extends Float32Array {
  constructor(x = 0, y = 0, z = 0) {
    super(3)
    this[0] = x
    this[1] = y
    this[2] = z
  }

  /** Adds v to this vector. */
  add(v: Vec3Like, out: Vec3 = this): Vec3 {
    out[0] = this[0] + v[0]
    out[1] = this[1] + v[1]
    out[2] = this[2] + v[2]
    return out
  }

  /** Subtracts v from this vector. */
  sub(v: Vec3Like, out: Vec3 = this): Vec3 {
    out[0] = this[0] - v[0]
    out[1] = this[1] - v[1]
    out[2] = this[2] - v[2]
    return out
  }

  /** Returns a new Vec3 with the same x, y and z values as this one. */
  clone(): Vec3 {
    return new Vec3(this[0], this[1], this[2])
  }

  /** Copies the values of the passed vector to this Vec3. */
  copy(input: Vec3Like): this {
    this[0] = input[0]
    this[1] = input[1]
    this[2] = input[2]
    return this
  }

  dot(v: Vec3Like): number {
    return this[0] * v[0] + this[1] * v[1] + this[2] * v[2]
  }

  cross(v: Vec3Like, out: Vec3 = this): Vec3 {
    const x = this[1] * v[2] - this[2] * v[1]
    const y = -(this[0] * v[2] - this[2] * v[0])
    const z = this[0] * v[1] - this[1] * v[0]
    out[0] = x
    out[1] = y
    out[2] = z
    return out
  }

  /** Computes the distance from this vector to v. */
  distanceTo(v: Vec3Like): number {
    return Math.hypot(this[0] - v[0], this[1] - v[1], this[2] - v[2])
  }

  scale(s: number, out: Vec3 = this): Vec3 {
    out[0] = this[0] * s
    out[1] = this[1] * s
    out[2] = this[2] * s
    return out
  }

  get length(): number {
    return Math.hypot(this[0], this[1], this[2])
  }

  normalize(out: Vec3 = this): Vec3 {
    const length = this.length
    out[0] = this[0] / length
    out[1] = this[1] / length
    out[2] = this[2] / length
    return out
  }

  static sub(v1: Vec3Like, v2: Vec3Like): Vec3 {
    return new Vec3(v1[0] - v2[0], v1[1] - v2[1], v1[2] - v2[2])
  }

  static add(v1: Vec3Like, v2: Vec3Like): Vec3 {
    return new Vec3(v1[0] + v2[0], v1[1] + v2[1], v1[2] + v2[2])
  }

  static scale(v: Vec3Like, s: number): Vec3 {
    return new Vec3(v[0] * s, v[1] * s, v[2] * s)
  }

  static cross(v1: Vec3Like, v2: Vec3Like): Vec3 {
    return new Vec3(
      v1[1] * v2[2] - v1[2] * v2[1],
      -(v1[0] * v2[2] - v1[2] * v2[0]),
      v1[0] * v2[1] - v1[1] * v2[0]
    )
  }

  static reflect(vec: Vec3Like, norm: Vec3Like, bounce: number): Vec3 {
    const dot = vec[0] * norm[0] + vec[1] * norm[1] + vec[2] * norm[2]
    return new Vec3(
      (vec[0] - 2 * dot * norm[0]) * bounce,
      (vec[1] - 2 * dot * norm[1]) * bounce,
      0
    )
  }
}
