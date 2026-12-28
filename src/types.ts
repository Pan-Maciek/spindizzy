import type Player from './entities/Player'
import type GameMap from './GameMap'
import type Vec3 from './math/Vec3'
import type Prism from './physics/Prism'

export type Vec3Tuple = readonly [number, number, number]
export type RGB = readonly [number, number, number]

export interface StyleData {
  top: {
    fill: RGB
    stroke: RGB
  }
  sides: {
    fill: RGB
    stroke: RGB
  }
}

export type MapElement =
  | ['Flat', Vec3Tuple, number]
  | ['Slide', Vec3Tuple, number, readonly [number, number, number, number]]
  | ['Arrow', Vec3Tuple, number]
  | ['Diamond', Vec3Tuple]
  | ['Water', Vec3Tuple, number, number]

export interface MapBackgroundGroup {
  extra: true
  mapBackround: RGB
}

export interface MapStyleGroup {
  style: StyleData
  elements: MapElement[]
}

export type MapGroup = MapBackgroundGroup | MapStyleGroup
export type MapData = MapGroup[]

export interface Collidable {
  readonly position: Vec3
  readonly height: number
  readonly prism: Prism
}

export interface GameContext {
  map: GameMap | null
  mapN: number
  mapE: number
  player: Player
  getMap(n: number, e: number): GameMap | null
  setMap(n: number, e: number): void
}
