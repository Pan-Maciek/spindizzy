import * as THREE from 'three'
import Style from './Style'
import Flat from './objects/Flat'
import Slide from './objects/Slide'
import Arrow from './objects/Arrow'
import Diamond from './entities/Diamond'
import Color from './Color'
import Water from './objects/Water'
import {
  addHeightShading,
  createGeometry,
  createLineMaterial,
  createLineSegments,
  createMesh,
  createMeshMaterial,
  segmentPositionsFromPairs
} from './rendering'
import type { Collidable, GameContext, MapData, Vec3Tuple } from './types'

interface StyleGroup {
  botPoints: number[]
  topPoints: number[]
  sidePoints: number[]
  lightSidePoints: number[]
  style: Style
}

/** An object that renders itself instead of being batched with its style group. */
interface MapObject {
  createRenderable(nextOrder: () => number): THREE.Object3D
  draw?(time: number): void
}

const cellKey = (x: number, y: number): number => x * 1024 + y

export default class GameMap {
  readonly group = new THREE.Group()
  readonly elements: Collidable[] = []
  readonly entities: Diamond[] = []
  readonly mapBackground: Color | null

  private readonly selfDrawn: MapObject[] = []
  private readonly blockGrid = new Map<number, Collidable[]>()
  private readonly nearby: Collidable[] = []

  constructor(data: MapData) {
    let mapBackground: Color | null = null
    const styleGroups: StyleGroup[] = []

    const addBlock = (block: Flat | Slide, builder: StyleGroup): void => {
      builder.topPoints.push(...block.top)
      builder.sidePoints.push(...block.sides[1])
      builder.sidePoints.push(...block.sides[0])
      builder.lightSidePoints.push(...block.sides[2])
      builder.lightSidePoints.push(...block.sides[3])
      builder.botPoints.push(...block.bottom)
      this.elements.push(block)
    }

    for (const groupData of data) {
      if ('extra' in groupData) {
        mapBackground = new Color(...groupData.mapBackround)
        continue
      }

      const builder: StyleGroup = {
        botPoints: [],
        topPoints: [],
        sidePoints: [],
        lightSidePoints: [],
        style: new Style(groupData.style)
      }
      styleGroups.push(builder)

      for (const element of groupData.elements) {
        const [rawType, ...args] = element as unknown as [string, ...unknown[]]

        switch (rawType.toLowerCase()) {
          case 'flat': {
            const block = new Flat(args[0] as Vec3Tuple, args[1] as number)
            addBlock(block, builder)
            break
          }
          case 'slide': {
            const block = new Slide(
              args[0] as Vec3Tuple,
              args[1] as number,
              args[2] as readonly [number, number, number, number]
            )
            addBlock(block, builder)
            break
          }
          case 'arrow': {
            const block = new Arrow(args[0] as Vec3Tuple, args[1] as number, builder.style)
            this.selfDrawn.push(block)
            break
          }
          case 'diamond': {
            const block = new Diamond(args[0] as Vec3Tuple)
            this.entities.push(block)
            break
          }
          case 'water': {
            const block = new Water(args[0] as Vec3Tuple, args[1] as number, args[2] as number, builder.style)
            this.selfDrawn.push(block)
            break
          }
        }
      }
    }

    this.mapBackground = mapBackground

    this.buildBlockGrid()
    this.buildRenderables(styleGroups)
  }

  private buildBlockGrid(): void {
    for (const block of this.elements) {
      const key = cellKey(Math.round(block.position[0]), Math.round(block.position[1]))
      const cell = this.blockGrid.get(key)
      if (cell) cell.push(block)
      else this.blockGrid.set(key, [block])
    }
  }

  /**
   * Returns collidable blocks in the 3x3 cells around a world position.
   * The array is reused: it is only valid until the next call.
   */
  getNearbyElements(x: number, y: number): readonly Collidable[] {
    const centerX = Math.round(x)
    const centerY = Math.round(y)
    const result = this.nearby
    result.length = 0

    for (let ix = centerX - 1; ix <= centerX + 1; ix++) {
      for (let iy = centerY - 1; iy <= centerY + 1; iy++) {
        const cell = this.blockGrid.get(cellKey(ix, iy))
        if (cell) {
          for (const block of cell) result.push(block)
        }
      }
    }

    return result
  }

  private buildRenderables(styleGroups: readonly StyleGroup[]): void {
    let order = 0
    const nextOrder = (): number => order++

    const addOutline = (points: Float32Array, stroke: Color): void => {
      this.group.add(createLineSegments(
        segmentPositionsFromPairs(points),
        createLineMaterial(stroke),
        nextOrder()
      ))
    }

    const addFaces = (vertices: number[], fill: Color, stroke: Color): void => {
      if (vertices.length === 0) return
      const points = new Float32Array(vertices)
      const geometry = createGeometry(points)
      addHeightShading(geometry)
      this.group.add(createMesh(geometry, createMeshMaterial(fill, true), nextOrder()))
      addOutline(points, stroke)
    }

    for (const { style, topPoints, sidePoints, lightSidePoints, botPoints } of styleGroups) {
      if (topPoints.length === 0) continue

      addFaces(topPoints, style.top.fill, style.top.stroke)
      addFaces(sidePoints, style.sides.fill, style.sides.stroke)
      addFaces(lightSidePoints, style.sides.fillLight, style.sides.stroke)
      if (botPoints.length > 0) addOutline(new Float32Array(botPoints), style.sides.stroke)
    }

    for (const object of this.selfDrawn) {
      this.group.add(object.createRenderable(nextOrder))
    }

    for (const entity of this.entities) {
      this.group.add(entity.createRenderable(nextOrder))
    }
  }

  update(game: GameContext, dt: number): void {
    for (const entity of this.entities) {
      entity.update(game, dt)
    }
  }

  draw(time: number): void {
    for (const object of this.selfDrawn) {
      object.draw?.(time)
    }
    for (const entity of this.entities) {
      entity.draw(time)
    }
  }
}
