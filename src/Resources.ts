import GameMap from './GameMap'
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

const loadMaps = (...ids: string[]): void => {
  for (const id of ids) resourcePromises.push(loadMap(id))
}

loadMaps(
  '0000', '0001', '0002', '0003',
  '0010', '0020',
  '0100', '0102', '0103',
  '0200', '0201',
  '0300', '0301', '0302', '0303',
  '1000', '1002', '1003',
  '2000', '2001',
  '3000', '3001'
)
resourcePromises.push(loadMap('testmap', 'resources/maps/testmap.json'))

loadSound('diamond', 'resources/sound/diamond.mp3')

export const waitForResources = (): Promise<void[]> => Promise.all(resourcePromises)

export default resources
