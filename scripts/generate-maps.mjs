import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const mapsDir = join(rootDir, 'static', 'resources', 'maps')

const AXIS_CODES = ['30', '20', '10', '00', '01', '02', '03']
const PALETTES = {
  purple: {
    background: [64, 21, 207],
    style: {
      top: { fill: [166, 74, 252], stroke: [255, 255, 255] },
      sides: { fill: [0, 0, 0], stroke: [255, 255, 255] }
    }
  },
  coral: {
    background: [64, 21, 207],
    style: {
      top: { fill: [203, 89, 74], stroke: [255, 255, 255] },
      sides: { fill: [140, 8, 75], stroke: [255, 255, 255] }
    }
  },
  lime: {
    background: [186, 232, 46],
    style: {
      top: { fill: [100, 7, 185], stroke: [255, 255, 255] },
      sides: { fill: [184, 110, 17], stroke: [255, 255, 255] }
    }
  },
  night: {
    background: [0, 0, 0],
    style: {
      top: { fill: [190, 255, 109], stroke: [64, 21, 207] },
      sides: { fill: [134, 134, 0], stroke: [64, 21, 207] }
    }
  },
  star: {
    background: [0, 0, 0],
    style: {
      top: { fill: [93, 108, 255], stroke: [226, 255, 86] },
      sides: { fill: [137, 23, 8], stroke: [226, 255, 86] }
    }
  },
  metal: {
    background: [0, 0, 0],
    style: {
      top: { fill: [237, 237, 237], stroke: [86, 67, 0] },
      sides: { fill: [95, 95, 95], stroke: [86, 67, 0] }
    }
  }
}

const WATER_STYLE = {
  top: { fill: [0, 0, 255], stroke: [0, 0, 0] },
  sides: { fill: [0, 0, 0], stroke: [0, 0, 0] }
}

// n, e -> { theme, archetype }
const LEVEL_PLAN = {
  '-3,-3': { theme: 'star', archetype: 'lake' },
  '-3,-2': { theme: 'night', archetype: 'crossroads' },
  '-3,-1': { theme: 'metal', archetype: 'terraces' },
  '-3,2': { theme: 'star', archetype: 'ramps' },
  '-3,3': { theme: 'night', archetype: 'pillars' },

  '-2,-3': { theme: 'star', archetype: 'pillars' },
  '-2,-2': { theme: 'metal', archetype: 'lake' },
  '-2,-1': { theme: 'metal', archetype: 'crossroads' },
  '-2,2': { theme: 'night', archetype: 'terraces' },
  '-2,3': { theme: 'star', archetype: 'courtyard' },

  '-1,-3': { theme: 'star', archetype: 'terraces' },
  '-1,-2': { theme: 'night', archetype: 'lake' },
  '-1,-1': { theme: 'coral', archetype: 'courtyard' },
  '-1,1': { theme: 'purple', archetype: 'ramps' },

  '0,-3': { theme: 'night', archetype: 'crossroads' },

  '1,-3': { theme: 'metal', archetype: 'lake' },
  '1,-2': { theme: 'star', archetype: 'ramps' },
  '1,-1': { theme: 'coral', archetype: 'courtyard' },
  '1,1': { theme: 'purple', archetype: 'terraces' },

  '2,-3': { theme: 'lime', archetype: 'pillars' },
  '2,-2': { theme: 'lime', archetype: 'lake' },
  '2,-1': { theme: 'lime', archetype: 'crossroads' },
  '2,2': { theme: 'night', archetype: 'ramps' },
  '2,3': { theme: 'night', archetype: 'lake' },

  '3,-3': { theme: 'lime', archetype: 'terraces' },
  '3,-2': { theme: 'lime', archetype: 'ramps' },
  '3,-1': { theme: 'lime', archetype: 'courtyard' }
}

const key = (p0, p1) => `${p0},${p1}`
const encodeAxis = value => (value > 0 ? `0${value}` : `${-value}0`)
const mapIdFor = (n, e) => `${encodeAxis(n)}${encodeAxis(e)}`

const inInterior = (p0, p1) => p0 >= -2 && p0 <= 3 && p1 >= -2 && p1 <= 3
const isBorder = (p0, p1) => p0 === -3 || p0 === 4 || p1 === -3 || p1 === 4

function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state += 0x6D2B79F5
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seedFor(n, e) {
  return (Math.imul(n + 10, 73856093) ^ Math.imul(e + 10, 19349663)) >>> 0
}

function shuffle(array, rng) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[array[i], array[j]] = [array[j], array[i]]
  }
  return array
}

function createGrid() {
  const cells = new Map()
  for (let p0 = -3; p0 <= 4; p0++) {
    for (let p1 = -3; p1 <= 4; p1++) {
      cells.set(key(p0, p1), {
        p0,
        p1,
        kind: 'flat',
        height: 0.5,
        z: 0,
        heights: null,
        water: false
      })
    }
  }
  return cells
}

function interiorCells() {
  const result = []
  for (let p0 = -2; p0 <= 3; p0++) {
    for (let p1 = -2; p1 <= 3; p1++) {
      result.push([p0, p1])
    }
  }
  return result
}

function setFlat(cells, p0, p1, height, z = 0) {
  if (!inInterior(p0, p1)) return false
  const cell = cells.get(key(p0, p1))
  if (!cell) return false
  cell.kind = 'flat'
  cell.height = height
  cell.z = z
  cell.heights = null
  cell.water = false
  return true
}

function rampHeightsToward(deltaP0, deltaP1) {
  // Heights order: [p1- p0+, p1- p0-, p1+ p0-, p1+ p0+]
  if (deltaP0 === 1) return [0.5, 0, 0, 0.5]
  if (deltaP0 === -1) return [0, 0.5, 0.5, 0]
  if (deltaP1 === 1) return [0, 0, 0.5, 0.5]
  return [0.5, 0.5, 0, 0]
}

function setSlide(cells, p0, p1, heights) {
  if (!inInterior(p0, p1)) return false
  const cell = cells.get(key(p0, p1))
  if (!cell) return false
  cell.kind = 'slide'
  cell.height = 0.5
  cell.z = 0
  cell.heights = heights
  cell.water = false
  return true
}

function removeCell(cells, p0, p1, water) {
  if (!inInterior(p0, p1)) return false
  const cell = cells.get(key(p0, p1))
  if (!cell) return false
  cell.kind = 'gap'
  cell.water = water
  cell.heights = null
  return true
}

function isBaseFlat(cell) {
  return cell && cell.kind === 'flat' && cell.height === 0.5 && cell.z === 0
}

function placePlateau(cells, p0Start, p1Start, sizeP0, sizeP1, height = 1) {
  const placed = []
  for (let p0 = p0Start; p0 < p0Start + sizeP0; p0++) {
    for (let p1 = p1Start; p1 < p1Start + sizeP1; p1++) {
      if (inInterior(p0, p1)) {
        setFlat(cells, p0, p1, height)
        placed.push([p0, p1])
      }
    }
  }
  return placed
}

function addRamps(cells, plateau, rng, maxRamps = 2) {
  const candidates = []
  const plateauKeys = new Set(plateau.map(([p0, p1]) => key(p0, p1)))

  for (const [p0, p1] of plateau) {
    for (const [dp0, dp1] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q0 = p0 + dp0
      const q1 = p1 + dp1
      if (!inInterior(q0, q1)) continue
      if (plateauKeys.has(key(q0, q1))) continue
      const cell = cells.get(key(q0, q1))
      if (!isBaseFlat(cell)) continue
      candidates.push({ q0, q1, dp0: -dp0, dp1: -dp1 })
    }
  }

  shuffle(candidates, rng)
  const used = new Set()
  let placed = 0
  for (const candidate of candidates) {
    const candidateKey = key(candidate.q0, candidate.q1)
    if (used.has(candidateKey)) continue
    setSlide(cells, candidate.q0, candidate.q1, rampHeightsToward(candidate.dp0, candidate.dp1))
    used.add(candidateKey)
    placed++
    if (placed >= maxRamps) break
  }
  return placed
}

function reachableBaseCells(cells) {
  const queue = []
  const seen = new Set()

  for (const cell of cells.values()) {
    if (isBorder(cell.p0, cell.p1) && isBaseFlat(cell)) {
      const k = key(cell.p0, cell.p1)
      seen.add(k)
      queue.push(cell)
    }
  }

  while (queue.length > 0) {
    const cell = queue.shift()
    for (const [dp0, dp1] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const neighbor = cells.get(key(cell.p0 + dp0, cell.p1 + dp1))
      if (!neighbor || !isBaseFlat(neighbor)) continue
      const k = key(neighbor.p0, neighbor.p1)
      if (seen.has(k)) continue
      seen.add(k)
      queue.push(neighbor)
    }
  }

  return [...seen].map(k => {
    const [p0, p1] = k.split(',').map(Number)
    return cells.get(key(p0, p1))
  })
}

function chooseCells(list, count, rng, predicate = () => true) {
  const filtered = list.filter(predicate)
  shuffle(filtered, rng)
  return filtered.slice(0, count)
}

function carvePond(cells, p0Start, p1Start, sizeP0, sizeP1, bridgeAxis, rng) {
  const removed = []
  const bridgeLine = bridgeAxis === 'p0'
    ? p0Start + Math.floor(rng() * sizeP0)
    : p1Start + Math.floor(rng() * sizeP1)

  for (let p0 = p0Start; p0 < p0Start + sizeP0; p0++) {
    for (let p1 = p1Start; p1 < p1Start + sizeP1; p1++) {
      if (!inInterior(p0, p1)) continue
      if (bridgeAxis === 'p0' && p0 === bridgeLine) continue
      if (bridgeAxis === 'p1' && p1 === bridgeLine) continue
      if (p0 < -2 || p0 > 3 || p1 < -2 || p1 > 3) continue
      removeCell(cells, p0, p1, true)
      removed.push([p0, p1])
    }
  }
  return removed
}

function randomInteriorRect(rng, minP0 = -2, maxP0 = 3, minP1 = -2, maxP1 = 3) {
  const p0 = minP0 + Math.floor(rng() * (maxP0 - minP0 + 1))
  const p1 = minP1 + Math.floor(rng() * (maxP1 - minP1 + 1))
  return [p0, p1]
}

function buildCourtyard(cells, rng) {
  const plateauP0 = -2 + Math.floor(rng() * 3)
  const plateauP1 = -2 + Math.floor(rng() * 3)
  const plateau = placePlateau(cells, plateauP0, plateauP1, 2, 2, 1)
  // Occasional L-shaped extension
  if (rng() < 0.5) {
    const [last0, last1] = plateau[plateau.length - 1]
    setFlat(cells, Math.min(3, last0 + 1), last1, 1)
    plateau.push([Math.min(3, last0 + 1), last1])
  }
  addRamps(cells, plateau, rng, 2 + Math.floor(rng() * 2))

  // Add a tall lone pillar
  const pillars = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  const [pillarCell] = chooseCells(pillars, 1, rng)
  if (pillarCell) setFlat(cells, pillarCell[0], pillarCell[1], 1.5)

  // A couple of open gaps / traits
  const gaps = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  for (const [p0, p1] of chooseCells(gaps, 2 + Math.floor(rng() * 2), rng)) {
    removeCell(cells, p0, p1, false)
  }
}

function buildTerraces(cells, rng) {
  const rectangles = []
  const firstW = 2 + Math.floor(rng() * 2)
  const firstH = 2 + Math.floor(rng() * 2)
  const first = [ -2 + Math.floor(rng() * (6 - firstW + 1)), -2 + Math.floor(rng() * (6 - firstH + 1)) ]
  rectangles.push({ p0: first[0], p1: first[1], w: firstW, h: firstH })

  for (let attempt = 0; attempt < 24 && rectangles.length < 2; attempt++) {
    const w = 1 + Math.floor(rng() * 2)
    const h = 1 + Math.floor(rng() * 2)
    const p0 = -2 + Math.floor(rng() * (6 - w + 1))
    const p1 = -2 + Math.floor(rng() * (6 - h + 1))
    const overlaps = rectangles.some(r =>
      p0 < r.p0 + r.w && p0 + w > r.p0 && p1 < r.p1 + r.h && p1 + h > r.p1
    )
    if (!overlaps) rectangles.push({ p0, p1, w, h })
  }

  for (const rect of rectangles) {
    const plateau = placePlateau(cells, rect.p0, rect.p1, rect.w, rect.h, 1)
    addRamps(cells, plateau, rng, 2)
  }

  // Small linked pond in remaining interior
  const freeInterior = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  if (freeInterior.length >= 4) {
    const [start0, start1] = freeInterior[Math.floor(rng() * freeInterior.length)]
    const pondCells = []
    for (let p0 = start0; p0 <= Math.min(3, start0 + 1); p0++) {
      for (let p1 = start1; p1 <= Math.min(3, start1 + 1); p1++) {
        if (isBaseFlat(cells.get(key(p0, p1)))) pondCells.push([p0, p1])
      }
    }
    for (const [p0, p1] of pondCells) removeCell(cells, p0, p1, true)
  }
}

function buildLake(cells, rng) {
  const sizeP0 = 2 + Math.floor(rng() * 3)
  const sizeP1 = 2 + Math.floor(rng() * 3)
  const startP0 = Math.max(-2, Math.min(3 - sizeP0 + 1, randomInteriorRect(rng, -2, 3)[0] - Math.floor(sizeP0 / 2)))
  const startP1 = Math.max(-2, Math.min(3 - sizeP1 + 1, randomInteriorRect(rng, -2, 3)[1] - Math.floor(sizeP1 / 2)))
  carvePond(cells, startP0, startP1, sizeP0, sizeP1, rng() < 0.5 ? 'p0' : 'p1', rng)

  const free = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  for (const [p0, p1] of chooseCells(free, 2, rng)) {
    setFlat(cells, p0, p1, 1)
  }

  // Occasional stray water puddle
  if (rng() < 0.5) {
    const more = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
    const [puddle] = chooseCells(more, 1, rng)
    if (puddle) removeCell(cells, puddle[0], puddle[1], true)
  }
}

function buildCrossroads(cells, rng) {
  const quadrants = [
    { p0: [-2, -1], p1: [-2, -1], water: rng() < 0.5 },
    { p0: [-2, -1], p1: [2, 3], water: rng() < 0.5 },
    { p0: [2, 3], p1: [-2, -1], water: rng() < 0.5 },
    { p0: [2, 3], p1: [2, 3], water: rng() < 0.5 }
  ]
  for (const quadrant of quadrants) {
    for (const p0 of quadrant.p0) {
      for (const p1 of quadrant.p1) {
        removeCell(cells, p0, p1, quadrant.water)
      }
    }
  }

  const crossCells = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  const pillars = chooseCells(crossCells, 2, rng)
  for (const [p0, p1] of pillars) {
    // Keep a lane through the center; pillars sit on the cross arms' outer edges.
    setFlat(cells, p0, p1, rng() < 0.35 ? 1.5 : 1)
  }

  const plateaus = []
  const remaining = crossCells.filter(([p0, p1]) => !pillars.some(([q0, q1]) => q0 === p0 && q1 === p1))
  for (const [p0, p1] of chooseCells(remaining, 1, rng)) {
    setFlat(cells, p0, p1, 1)
    plateaus.push([p0, p1])
  }
  addRamps(cells, plateaus, rng, 1)
}

function buildRamps(cells, rng) {
  const centerP0 = -1 + Math.floor(rng() * 2)
  const centerP1 = -1 + Math.floor(rng() * 2)
  const plateau = placePlateau(cells, centerP0, centerP1, 2, 2, 1)
  addRamps(cells, plateau, rng, 3 + Math.floor(rng() * 2))

  // Secondary raised block
  const free = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  const [secondary] = chooseCells(free, 1, rng, ([p0, p1]) =>
    Math.abs(p0 - centerP0) > 1 || Math.abs(p1 - centerP1) > 1
  )
  if (secondary) {
    setFlat(cells, secondary[0], secondary[1], 1.5)
  }

  // Optional gap / water features
  const remaining = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  for (const [p0, p1] of chooseCells(remaining, 2, rng)) {
    removeCell(cells, p0, p1, rng() < 0.5)
  }
}

function buildPillars(cells, rng) {
  const available = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  shuffle(available, rng)
  const occupied = new Set()
  let placed = 0
  for (const [p0, p1] of available) {
    if (placed >= 7 + Math.floor(rng() * 4)) break
    if (occupied.has(key(p0, p1))) continue
    const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    if (neighbors.some(([dp0, dp1]) => occupied.has(key(p0 + dp0, p1 + dp1)))) continue
    const height = rng() < 0.3 ? 1.5 : 1
    setFlat(cells, p0, p1, height)
    occupied.add(key(p0, p1))
    placed++
  }

  const free = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  for (const [p0, p1] of chooseCells(free, 3, rng)) {
    removeCell(cells, p0, p1, rng() < 0.5)
  }

  const rampable = interiorCells().filter(([p0, p1]) => isBaseFlat(cells.get(key(p0, p1))))
  for (const [p0, p1] of chooseCells(rampable, 2, rng)) {
    const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(rng() * 4)]
    setSlide(cells, p0, p1, rampHeightsToward(dir[0], dir[1]))
  }
}

const ARCHETYPES = {
  courtyard: buildCourtyard,
  terraces: buildTerraces,
  lake: buildLake,
  crossroads: buildCrossroads,
  ramps: buildRamps,
  pillars: buildPillars
}

function generateMap(n, e, plan) {
  const rng = mulberry32(seedFor(n, e))
  const palette = PALETTES[plan.theme]
  const cells = createGrid()
  ARCHETYPES[plan.archetype](cells, rng)

  const occupied = new Set()
  const elements = []
  const waterElements = []

  const orderedCells = [...cells.values()].sort((a, b) => (a.p0 - b.p0) || (a.p1 - b.p1))

  for (const cell of orderedCells) {
    if (cell.kind === 'gap') continue
    if (cell.kind === 'slide' && cell.heights) {
      elements.push(['Slide', [cell.p0, cell.p1, cell.z], cell.height, cell.heights])
    } else {
      elements.push(['Flat', [cell.p0, cell.p1, cell.z], cell.height])
    }
  }

  // Off-map orientation marker, matching existing levels.
  elements.push(['Flat', [-6, 0, 0], 0.5])
  elements.push(['Arrow', [-6, 0, 0.5], 1])

  // Diamonds on reachable base floor cells.
  const reachable = reachableBaseCells(cells)
  const preferredDiamonds = reachable.filter(cell => !isBorder(cell.p0, cell.p1))
  const diamondPool = preferredDiamonds.length > 0 ? preferredDiamonds : reachable
  const diamonds = chooseCells(diamondPool, preferredDiamonds.length >= 2 && rng() < 0.35 ? 2 : 1, rng)
  for (const cell of diamonds) {
    occupied.add(key(cell.p0, cell.p1))
    elements.push(['Diamond', [cell.p0, cell.p1, 0.5]])
  }

  // Arrows guide the eye across the level.
  const arrowPool = reachable.filter(cell => !occupied.has(key(cell.p0, cell.p1)))
  const arrows = chooseCells(arrowPool, 1 + Math.floor(rng() * 3), rng)
  for (const cell of arrows) {
    occupied.add(key(cell.p0, cell.p1))
    elements.push(['Arrow', [cell.p0, cell.p1, 0.5], Math.floor(rng() * 4)])
  }

  for (const cell of orderedCells) {
    if (cell.kind === 'gap' && cell.water) {
      waterElements.push(['Water', [cell.p0, cell.p1, 0.5], 1, 1])
    }
  }

  const map = [
    { extra: true, mapBackround: palette.background },
    { style: palette.style, elements }
  ]
  if (waterElements.length > 0) {
    map.push({ style: WATER_STYLE, elements: waterElements })
  }
  return map
}

mkdirSync(mapsDir, { recursive: true })
let created = 0
let skipped = 0

for (const nCode of AXIS_CODES) {
  for (const eCode of AXIS_CODES) {
    const n = nCode[0] === '0' ? Number(nCode[1]) : -Number(nCode[0])
    const e = eCode[0] === '0' ? Number(eCode[1]) : -Number(eCode[0])
    const id = `${nCode}${eCode}`
    const filePath = join(mapsDir, `map${id}.json`)

    if (existsSync(filePath)) {
      skipped++
      continue
    }

    const plan = LEVEL_PLAN[`${n},${e}`]
    if (!plan) throw new Error(`Missing level plan for ${n},${e} (${id})`)

    const map = generateMap(n, e, plan)
    writeFileSync(filePath, JSON.stringify(map, null, 4) + '\n')
    created++
  }
}

console.log(`Generated ${created} maps, skipped ${skipped} existing maps.`)
