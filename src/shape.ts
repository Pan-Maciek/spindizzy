import Settings from './Settings'
import type { Vec3Like } from './math/Vec3'
import type { Vec3Tuple } from './types'

const s = 1 + Settings.blocksSpacing

export const shape = (points: readonly Vec3Tuple[], v?: Vec3Like): Float32Array => {
  let offsetX = 0
  let offsetY = 0
  let offsetZ = 0

  if (v) {
    offsetX = (v[0] - 0.5) * s
    offsetY = (v[1] - 0.5) * s
    offsetZ = v[2]
  }

  const indices = points.length === 3 ? [0, 1, 2] : [0, 1, 2, 2, 3, 0]
  const result = new Float32Array(indices.length * 3)

  for (let i = 0; i < indices.length; i++) {
    const point = points[indices[i]]
    result[i * 3] = point[0] + offsetX
    result[i * 3 + 1] = point[1] + offsetY
    result[i * 3 + 2] = point[2] + offsetZ
  }

  return result
}
