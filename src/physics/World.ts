import { MAP_MAX, MAP_MIN, MAP_SIZE } from './const'
import type Prism from './Prism'

export interface CellSource {
  /** Returns the solids of one cell of this map. */
  prismsAt(x: number, y: number): readonly Prism[]
}

/** A prism with the offset of its map relative to the current one. */
export interface PlacedPrism {
  prism: Prism
  offsetX: number
  offsetY: number
}

/**
 * Collision view of the whole world, in the coordinates of the current map.
 * Cells past the border come from the neighbouring maps, so the player can not
 * end up inside a block when the map changes.
 */
export default class World {
  constructor(
    private readonly mapN: number,
    private readonly mapE: number,
    private readonly getMap: (n: number, e: number) => CellSource | null
  ) {}

  /** Collects the solids in the 3x3 cells around a position. */
  nearby(x: number, y: number): PlacedPrism[] {
    const centerX = Math.round(x)
    const centerY = Math.round(y)
    const result: PlacedPrism[] = []

    for (let ix = centerX - 1; ix <= centerX + 1; ix++) {
      const stepX = ix < MAP_MIN ? -1 : ix > MAP_MAX ? 1 : 0
      const offsetX = stepX * MAP_SIZE

      for (let iy = centerY - 1; iy <= centerY + 1; iy++) {
        const stepY = iy < MAP_MIN ? -1 : iy > MAP_MAX ? 1 : 0
        const offsetY = stepY * MAP_SIZE
        const map = this.getMap(this.mapN - stepX, this.mapE + stepY)
        if (!map) continue

        for (const prism of map.prismsAt(ix - offsetX, iy - offsetY)) {
          result.push({ prism, offsetX, offsetY })
        }
      }
    }

    return result
  }
}
