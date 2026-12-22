import * as THREE from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type Color from './Color'
import Settings from './Settings'

const lineMaterials: LineMaterial[] = []
const currentResolution = new THREE.Vector2(1, 1)

export const setLineResolution = (width: number, height: number): void => {
  currentResolution.set(width, height)
  for (const material of lineMaterials) {
    material.resolution.copy(currentResolution)
  }
}

export const toThreeColor = (color: Color): THREE.Color =>
  new THREE.Color().setRGB(color[0], color[1], color[2], THREE.LinearSRGBColorSpace)

export const createMeshMaterial = (
  color: Color,
  vertexColors = false
): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color: toThreeColor(color),
    side: THREE.DoubleSide,
    vertexColors
  })

export const createLineMaterial = (color: Color): LineMaterial => {
  const material = new LineMaterial({
    color: toThreeColor(color),
    linewidth: Settings.lineWidth,
    worldUnits: false
  })
  material.resolution.copy(currentResolution)
  lineMaterials.push(material)
  return material
}

export const createGeometry = (positions: Float32Array): THREE.BufferGeometry => {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  return geometry
}

/** Adds a subtle height-based brightness gradient to level meshes. */
export const addHeightShading = (geometry: THREE.BufferGeometry): void => {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  const array = position.array as Float32Array
  const colors = new Float32Array(array.length)

  for (let i = 0; i < array.length; i += 3) {
    const z = array[i + 2]
    const brightness = Math.min(1, Math.max(0.8, 0.95 + (-0.5 - z) * 0.1))
    colors[i] = brightness
    colors[i + 1] = brightness
    colors[i + 2] = brightness
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}

const pushSegment = (
  out: number[],
  positions: Float32Array,
  a: number,
  b: number
): void => {
  const ai = a * 3
  const bi = b * 3
  const ax = positions[ai]
  const ay = positions[ai + 1]
  const az = positions[ai + 2]
  const bx = positions[bi]
  const by = positions[bi + 1]
  const bz = positions[bi + 2]

  if (ax === bx && ay === by && az === bz) return
  out.push(ax, ay, az, bx, by, bz)
}

/** Converts a sequential vertex pair list (like gl.LINES) to segment buffers. */
export const segmentPositionsFromPairs = (positions: Float32Array): Float32Array => {
  const out: number[] = []
  const vertexCount = positions.length / 3
  for (let i = 0; i + 1 < vertexCount; i += 2) {
    pushSegment(out, positions, i, i + 1)
  }
  return new Float32Array(out)
}

/** Converts a closed outline (like gl.LINE_LOOP) to segment buffers. */
export const segmentPositionsFromLoop = (positions: Float32Array): Float32Array => {
  const out: number[] = []
  const vertexCount = positions.length / 3
  for (let i = 0; i < vertexCount; i++) {
    pushSegment(out, positions, i, (i + 1) % vertexCount)
  }
  return new Float32Array(out)
}

export const createMesh = (
  geometry: THREE.BufferGeometry,
  material: THREE.MeshBasicMaterial,
  renderOrder: number
): THREE.Mesh => {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = renderOrder
  return mesh
}

export const createLineSegments = (
  segments: Float32Array,
  material: LineMaterial,
  renderOrder: number
): LineSegments2 => {
  const geometry = new LineSegmentsGeometry()
  geometry.setPositions(segments)
  const lines = new LineSegments2(geometry, material)
  lines.frustumCulled = false
  lines.renderOrder = renderOrder
  return lines
}

export const createLineLoop = (
  positions: Float32Array,
  material: LineMaterial,
  renderOrder: number
): LineSegments2 =>
  createLineSegments(segmentPositionsFromLoop(positions), material, renderOrder)

export const updateLineLoop = (
  lines: LineSegments2,
  positions: Float32Array
): void => {
  lines.geometry.setPositions(segmentPositionsFromLoop(positions))
}

export const updateGeometryPositions = (
  geometry: THREE.BufferGeometry,
  positions: Float32Array
): void => {
  const attribute = geometry.getAttribute('position') as THREE.BufferAttribute
  const array = attribute.array as Float32Array
  array.set(positions)
  attribute.needsUpdate = true
}
