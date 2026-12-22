import * as THREE from 'three'
import { degToRad } from './math/Util'
import Player from './entities/Player'
import Settings from './Settings'
import Resources, { waitForResources } from './Resources'
import { toThreeColor } from './rendering'
import type GameMap from './GameMap'
import type { GameContext } from './types'

const PLAYER_RENDER_ORDER = 1_000_000

export default function createGame(container: HTMLElement, width: number, height: number): void {
  const cos = Math.cos(degToRad(Settings.projectionAngle))
  const sin = Math.sin(degToRad(Settings.projectionAngle))
  const frameTime = Settings.frameTime

  const aspectX = width < height ? 1 : height / width
  const aspectY = width < height ? width / height : 1

  // Orthographic isometric projection matching the original WebGL matrix.
  const projectionMatrix = new THREE.Matrix4().set(
    -cos * aspectX * 0.1, cos * aspectX * 0.1, 0, 0,
    -sin * aspectY * 0.1, -sin * aspectY * 0.1, -aspectY * 0.1, 0,
    0, 0, 0.1, 0,
    0, 0, 0, 1
  )

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  } catch {
    const message = document.createElement('div')
    message.textContent = 'Sadly your browser does not support webgl :/'
    container.appendChild(message)
    return
  }

  container.appendChild(canvas)
  renderer.setPixelRatio(1)
  renderer.setSize(width, height)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.setClearColor(0x000000, 1)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  camera.projectionMatrix.copy(projectionMatrix)
  camera.projectionMatrixInverse.copy(projectionMatrix).invert()
  camera.matrixAutoUpdate = false
  camera.matrixWorldAutoUpdate = false
  camera.matrix.identity()
  camera.matrixWorld.identity()
  camera.matrixWorldInverse.identity()

  const player = new Player([0, 0, 0])
  let playerOrder = PLAYER_RENDER_ORDER
  scene.add(player.createRenderable(() => playerOrder++))

  const state: GameContext = {
    map: null,
    mapN: 0,
    mapE: 0,
    player,
    setMap(n: number, e: number) {
      this.mapN = n
      this.mapE = e

      let mapId = ''
      if (n > 0) mapId += `0${n}`
      else mapId += `${-n}0`
      if (e > 0) mapId += `0${e}`
      else mapId += `${-e}0`

      const nextMap: GameMap | null = Resources.maps[mapId] ?? null
      if (this.map && this.map !== nextMap) scene.remove(this.map.group)
      this.map = nextMap

      if (this.map) {
        this.map.group.visible = this.map.elements.length > 0
        if (!this.map.group.parent) scene.add(this.map.group)
        if (this.map.mapBackground) {
          renderer.setClearColor(toThreeColor(this.map.mapBackground), 1)
        }
      }
    }
  }

  window.addEventListener('keydown', (event) => {
    switch (event.key) {
      case 'a':
        state.player.move[1] = -0.3
        break
      case 'd':
        state.player.move[1] = 0.3
        break
      case 's':
        state.player.move[0] = 0.3
        break
      case 'w':
        state.player.move[0] = -0.3
        break
    }
  })

  window.addEventListener('keyup', (event) => {
    switch (event.key) {
      case 'a':
      case 'd':
        state.player.move[1] = 0
        break
      case 's':
      case 'w':
        state.player.move[0] = 0
        break
    }
  })

  const update = (dt: number): void => {
    if (state.map) state.map.update(state, dt)
    state.player.update(state.map, dt, state)
  }

  const draw = (): void => {
    if (state.map && state.map.elements.length > 0) state.map.draw()
    state.player.draw()
    renderer.render(scene, camera)
  }

  const meter = new window.FPSMeter()
  let acc = 0
  let lastTime = 0
  let running = false

  const gameLoop = (time: number): void => {
    if (!running) return
    requestAnimationFrame(gameLoop)

    meter.tickStart()
    acc += time - lastTime
    lastTime = time

    const needRedraw = acc > frameTime
    while (acc > frameTime) {
      acc -= frameTime
      update(frameTime / 1000)
    }
    if (needRedraw) draw()

    meter.tick()
  }

  const start = (): void => {
    running = true
    requestAnimationFrame((time) => {
      lastTime = time
      requestAnimationFrame(gameLoop)
    })
  }

  waitForResources().then(() => {
    state.setMap(0, 0)
    start()
  })
}
