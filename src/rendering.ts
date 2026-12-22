import * as THREE from 'three'
import type Color from './Color'

export const toThreeColor = (color: Color): THREE.Color =>
  new THREE.Color().setRGB(color[0], color[1], color[2], THREE.LinearSRGBColorSpace)

export const createMeshMaterial = (color: Color): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color: toThreeColor(color),
    side: THREE.DoubleSide
  })

export const createLineMaterial = (color: Color): THREE.LineBasicMaterial =>
  new THREE.LineBasicMaterial({
    color: toThreeColor(color)
  })

export const createGeometry = (positions: Float32Array): THREE.BufferGeometry => {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  return geometry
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
  geometry: THREE.BufferGeometry,
  material: THREE.LineBasicMaterial,
  renderOrder: number
): THREE.LineSegments => {
  const lines = new THREE.LineSegments(geometry, material)
  lines.frustumCulled = false
  lines.renderOrder = renderOrder
  return lines
}

export const createLineLoop = (
  geometry: THREE.BufferGeometry,
  material: THREE.LineBasicMaterial,
  renderOrder: number
): THREE.LineLoop => {
  const lines = new THREE.LineLoop(geometry, material)
  lines.frustumCulled = false
  lines.renderOrder = renderOrder
  return lines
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
