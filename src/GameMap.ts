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

interface StyleGroupBuilder {
  botPoints: number[]
  topPoints: number[]
  sidePoints: number[]
  lightSidePoints: number[]
  style: Style
}

interface StyleGroup {
  topPoints: Float32Array
  sidePoints: Float32Array
  botPoints: Float32Array
  lightSidePoints: Float32Array
  topLength: number
  sideLength: number
  botLength: number
  lightSideLength: number
  style: Style
}

export default class GameMap {
  readonly group = new THREE.Group()
  readonly elements: Collidable[] = []
  readonly entities: Diamond[] = []
  readonly mapBackground: Color | null

  private readonly selfDrawn: Array<Arrow | Water> = []
  private readonly styleGroups: StyleGroup[] = []
  private readonly blockGrid = new Map<string, Collidable[]>()

  constructor(data: MapData) {
    let mapBackground: Color | null = null
    const builders: StyleGroupBuilder[] = []

    const addBlock = (block: Flat | Slide, builder: StyleGroupBuilder): void => {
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

      const builder: StyleGroupBuilder = {
        botPoints: [],
        topPoints: [],
        sidePoints: [],
        lightSidePoints: [],
        style: new Style(groupData.style)
      }
      builders.push(builder)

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

    for (const builder of builders) {
      const topPoints = new Float32Array(builder.topPoints)
      const sidePoints = new Float32Array(builder.sidePoints)
      const botPoints = new Float32Array(builder.botPoints)
      const lightSidePoints = new Float32Array(builder.lightSidePoints)
      this.styleGroups.push({
        topPoints,
        sidePoints,
        botPoints,
        lightSidePoints,
        topLength: topPoints.length / 3,
        sideLength: sidePoints.length / 3,
        botLength: botPoints.length / 3,
        lightSideLength: lightSidePoints.length / 3,
        style: builder.style
      })
    }

    this.buildBlockGrid()
    this.buildRenderables()
  }

  private buildBlockGrid(): void {
    for (const block of this.elements) {
      const cellKey = `${Math.round(block.position[0])},${Math.round(block.position[1])}`
      const cell = this.blockGrid.get(cellKey)
      if (cell) cell.push(block)
      else this.blockGrid.set(cellKey, [block])
    }
  }

  /** Returns collidable blocks in the 3x3 cells around a world position. */
  getNearbyElements(x: number, y: number): Collidable[] {
    const centerX = Math.round(x)
    const centerY = Math.round(y)
    const result: Collidable[] = []

    for (let ix = centerX - 1; ix <= centerX + 1; ix++) {
      for (let iy = centerY - 1; iy <= centerY + 1; iy++) {
        const cell = this.blockGrid.get(`${ix},${iy}`)
        if (cell) {
          for (const block of cell) result.push(block)
        }
      }
    }

    return result
  }

  private buildRenderables(): void {
    let order = 0
    const nextOrder = (): number => order++

    for (const group of this.styleGroups) {
      if (group.topLength === 0) continue

      const topGeometry = createGeometry(group.topPoints)
      addHeightShading(topGeometry)
      this.group.add(
        createMesh(topGeometry, createMeshMaterial(group.style.top.fill, true), nextOrder()),
        createLineSegments(
          segmentPositionsFromPairs(group.topPoints),
          createLineMaterial(group.style.top.stroke),
          nextOrder()
        )
      )

      if (group.sideLength > 0) {
        const sideGeometry = createGeometry(group.sidePoints)
        addHeightShading(sideGeometry)
        this.group.add(
          createMesh(sideGeometry, createMeshMaterial(group.style.sides.fill, true), nextOrder()),
          createLineSegments(
            segmentPositionsFromPairs(group.sidePoints),
            createLineMaterial(group.style.sides.stroke),
            nextOrder()
          )
        )
      }

      if (group.lightSideLength > 0) {
        const lightGeometry = createGeometry(group.lightSidePoints)
        addHeightShading(lightGeometry)
        this.group.add(
          createMesh(lightGeometry, createMeshMaterial(group.style.sides.fillLight, true), nextOrder()),
          createLineSegments(
            segmentPositionsFromPairs(group.lightSidePoints),
            createLineMaterial(group.style.sides.stroke),
            nextOrder()
          )
        )
      }

      if (group.botLength > 0) {
        this.group.add(
          createLineSegments(
            segmentPositionsFromPairs(group.botPoints),
            createLineMaterial(group.style.sides.stroke),
            nextOrder()
          )
        )
      }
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
      object.draw(time)
    }
    for (const entity of this.entities) {
      entity.draw(time)
    }
  }
}
