import GameMap from './GameMap'
import { MAP_AXIS_CODES } from './mapId'
import type { MapData } from './types'

const resourcePromises: Promise<void>[] = []

const resources = {
  maps: {} as Partial<Record<string, GameMap>>,
  sounds: {} as Partial<Record<string, HTMLAudioElement>>
}

const resolveResource = (path: string): string => `${import.meta.env.BASE_URL}${path}`

const loadMap = async (id: string, path = `resources/maps/map${id}.json`): Promise<void> => {
  const resolvedUrl = resolveResource(path)
  const response = await fetch(resolvedUrl)
  if (!response.ok) {
    throw new Error(`Failed to load resource ${resolvedUrl}: ${response.status} ${response.statusText}`)
  }
  const json = await response.json() as MapData
  resources.maps[id] = new GameMap(json)
}

const loadSound = (name: string, path: string): void => {
  resources.sounds[name] = new Audio(resolveResource(path))
}

for (const nCode of MAP_AXIS_CODES) {
  for (const eCode of MAP_AXIS_CODES) {
    resourcePromises.push(loadMap(`${nCode}${eCode}`))
  }
}
resourcePromises.push(loadMap('testmap', 'resources/maps/testmap.json'))

loadSound('diamond', 'resources/sound/diamond.mp3')

export const waitForResources = (): Promise<void[]> => Promise.all(resourcePromises)

export default resources
