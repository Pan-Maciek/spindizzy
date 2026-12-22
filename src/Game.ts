import * as THREE from 'three'
import { degToRad } from './math/Util'
import Player from './entities/Player'
import Settings from './Settings'
import Resources, { waitForResources } from './Resources'
import { toThreeColor, setLineResolution } from './rendering'
import { decodeAxis, encodeMapId } from './mapId'
import type GameMap from './GameMap'
import type { GameContext } from './types'

const PLAYER_RENDER_ORDER = 1_000_000
const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'
])

export default function createGame(container: HTMLElement): void {
  const cos = Math.cos(degToRad(Settings.projectionAngle))
  const sin = Math.sin(degToRad(Settings.projectionAngle))

  const canvas = document.createElement('canvas')

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    })
  } catch {
    const message = document.createElement('div')
    message.textContent = 'Sadly your browser does not support webgl :/'
    container.appendChild(message)
    return
  }

  container.appendChild(canvas)
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.setClearColor(0x090615, 1)

  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  camera.matrixAutoUpdate = false
  camera.matrixWorldAutoUpdate = false
  camera.matrix.identity()
  camera.matrixWorld.identity()
  camera.matrixWorldInverse.identity()

  const updateProjection = (width: number, height: number): void => {
    const aspectX = width < height ? 1 : height / width
    const aspectY = width < height ? width / height : 1
    const zoom = Settings.zoom * 0.1

    // Orthographic isometric projection matching the original WebGL matrix.
    const projectionMatrix = new THREE.Matrix4().set(
      -cos * aspectX * zoom, cos * aspectX * zoom, 0, 0,
      -sin * aspectY * zoom, -sin * aspectY * zoom, -aspectY * zoom, 0,
      0, 0, zoom, 0,
      0, 0, 0, 1
    )
    camera.projectionMatrix.copy(projectionMatrix)
    camera.projectionMatrixInverse.copy(projectionMatrix).invert()
  }

  const resize = (): void => {
    const width = container.clientWidth || window.innerWidth
    const height = container.clientHeight || window.innerHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height, false)
    updateProjection(width, height)
    setLineResolution(width, height)
  }

  resize()
  window.addEventListener('resize', resize)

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

      const mapId = encodeMapId(n, e)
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

  const pressed = new Set<string>()

  const applyDeadzone = (value: number): number => {
    const magnitude = Math.abs(value)
    if (magnitude <= Settings.controllerDeadzone) return 0
    const scaled = (magnitude - Settings.controllerDeadzone) / (1 - Settings.controllerDeadzone)
    return Math.sign(value) * Math.min(1, scaled)
  }

  const readGamepadInput = (): { x: number; y: number } => {
    if (!navigator.getGamepads) return { x: 0, y: 0 }

    let pad: Gamepad | null = null
    for (const candidate of navigator.getGamepads()) {
      if (candidate && candidate.connected) {
        pad = candidate
        break
      }
    }
    if (!pad) return { x: 0, y: 0 }

    let x = 0
    let y = 0

    // Left stick is screen-relative. Compensate for the isometric projection
    // so pushing the stick in a visible direction moves the player that way.
    const stickX = applyDeadzone(pad.axes[0] ?? 0)
    const stickY = applyDeadzone(pad.axes[1] ?? 0)
    const stickMagnitude = Math.min(1, Math.hypot(stickX, stickY))
    if (stickMagnitude > 0) {
      const a = stickX / cos
      const b = stickY / sin
      const worldX = (b - a) / 2
      const worldY = (b + a) / 2
      const worldLength = Math.hypot(worldX, worldY)
      if (worldLength > 0) {
        x += (worldX / worldLength) * stickMagnitude
        y += (worldY / worldLength) * stickMagnitude
      }
    }

    const pressedButton = (index: number): boolean => {
      const button = pad.buttons[index]
      return !!button && (button.pressed || button.value > 0.5)
    }

    // D-pad follows the grid-aligned keyboard directions for precise movement.
    if (pressedButton(12)) x -= 1 // up
    if (pressedButton(13)) x += 1 // down
    if (pressedButton(14)) y -= 1 // left
    if (pressedButton(15)) y += 1 // right

    return { x, y }
  }

  const updateInput = (): void => {
    let x = 0
    let y = 0
    if (pressed.has('KeyW') || pressed.has('ArrowUp')) x -= 1
    if (pressed.has('KeyS') || pressed.has('ArrowDown')) x += 1
    if (pressed.has('KeyA') || pressed.has('ArrowLeft')) y -= 1
    if (pressed.has('KeyD') || pressed.has('ArrowRight')) y += 1

    const gamepad = readGamepadInput()
    x += gamepad.x
    y += gamepad.y

    state.player.setInput(x, y)
  }

  window.addEventListener('keydown', (event) => {
    if (!MOVE_KEYS.has(event.code)) return
    event.preventDefault()
    if (!pressed.has(event.code)) {
      pressed.add(event.code)
      updateInput()
    }
  })

  window.addEventListener('keyup', (event) => {
    if (pressed.delete(event.code)) updateInput()
  })

  window.addEventListener('blur', () => {
    if (pressed.size === 0) return
    pressed.clear()
    updateInput()
  })

  const update = (dt: number): void => {
    if (state.map) state.map.update(state, dt)
    state.player.update(state.map, dt, state)
  }

  const draw = (time: number): void => {
    if (state.map && state.map.elements.length > 0) state.map.draw(time)
    state.player.draw()
    renderer.render(scene, camera)
  }

  let lastTime: number | null = null
  let accumulator = 0
  let elapsed = 0

  const frame = (time: number): void => {
    requestAnimationFrame(frame)

    if (lastTime === null) lastTime = time
    let delta = (time - lastTime) / 1000
    lastTime = time

    if (delta < 0) delta = 0
    if (delta > Settings.maxFrameTime) delta = Settings.maxFrameTime

    elapsed += delta
    accumulator += delta
    updateInput()

    let steps = 0
    while (accumulator >= Settings.fixedTimeStep && steps < Settings.maxSubSteps) {
      update(Settings.fixedTimeStep)
      accumulator -= Settings.fixedTimeStep
      steps++
    }
    if (steps === Settings.maxSubSteps) accumulator = 0

    draw(elapsed)
  }

  waitForResources()
    .then(() => {
      const startMap = new URLSearchParams(window.location.search).get('map')
      if (startMap && /^\d{4}$/.test(startMap)) {
        state.setMap(decodeAxis(startMap.slice(0, 2)), decodeAxis(startMap.slice(2, 4)))
      } else {
        state.setMap(0, 0)
      }
      requestAnimationFrame(frame)
    })
    .catch(console.error)
}
