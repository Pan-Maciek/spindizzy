import Vec3, { type Vec3Like } from './Vec3'

const __PI180__ = Math.PI / 180
const __180PI__ = 180 / Math.PI

/** Convert degrees to radians. */
export const degToRad = (deg: number): number => deg * __PI180__

/** Convert radians to degrees. */
export const radToDeg = (rad: number): number => rad * __180PI__

/** Go one step in direction of goal. */
export const approach = (goal: number, current: number, step: number): number => {
  const distance = goal - current

  if (distance > step) return current + step
  if (distance < -step) return current - step

  return goal
}

const v010 = new Vec3(0, 1, 0)
const v100 = new Vec3(1, 0, 0)

export const side = (p1: Vec3Like, p2: Vec3Like): Vec3 => {
  const dx = p1[0] - p2[0]
  const dy = p1[1] - p2[1]

  if (dy > dx) {
    if (dy > -dx) return v010
    else return v100
  } else {
    if (dy > -dx) return v100
    else return v010
  }
}
