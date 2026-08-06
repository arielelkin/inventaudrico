import type { Cell, ImageFeatures, Tile } from './types'
import { tileImage } from './data/inventory'

const CACHE_KEY = 'tile-image-features-v2'

export type ColourDirection = {
  dominantTileIds: Set<string>
  secondaryTileIds: Set<string>
  dominance: number
}

function limitTilesForDiversity(tiles: Tile[], capacity: number, diversity: number, direction?: ColourDirection) {
  const eligible = tiles.filter((tile) => tile.good > 0)
  const target = Math.min(eligible.length, capacity, Math.max(1, Math.round(capacity * diversity / 100)))
  const selected: Tile[] = []
  const addFrom = (source: Tile[], count: number) => {
    for (const tile of source) {
      if (selected.length >= count || selected.includes(tile)) continue
      selected.push(tile)
    }
  }

  if (direction) {
    addFrom(eligible.filter((tile) => direction.dominantTileIds.has(tile.id)), Math.round(target * direction.dominance / 100))
    addFrom(eligible.filter((tile) => direction.secondaryTileIds.has(tile.id)), target)
  }
  addFrom(eligible, target)

  let stock = selected.reduce((total, tile) => total + tile.good, 0)
  for (const tile of eligible) {
    if (stock >= capacity) break
    if (selected.includes(tile)) continue
    selected.push(tile)
    stock += tile.good
  }
  return selected
}

function rgbToHsl(r: number, g: number, b: number) {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  const delta = max - min
  if (!delta) return { hue: 0, saturation: 0, lightness }
  const saturation = delta / (1 - Math.abs(2 * lightness - 1))
  let hue = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  hue = ((hue * 60) + 360) % 360
  return { hue, saturation, lightness }
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

async function extractFeatures(tile: Tile): Promise<ImageFeatures> {
  const source = tileImage(tile)
  if (!source) throw new Error(`No image for ${tile.name}`)
  const image = await loadImage(source)
  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas is unavailable')

  // Ignore the outer 6% where floor/background is most likely to appear.
  const insetX = image.naturalWidth * 0.06
  const insetY = image.naturalHeight * 0.06
  context.drawImage(
    image,
    insetX,
    insetY,
    image.naturalWidth - insetX * 2,
    image.naturalHeight - insetY * 2,
    0,
    0,
    size,
    size,
  )
  const pixels = context.getImageData(0, 0, size, size).data
  let red = 0
  let green = 0
  let blue = 0
  let edge = 0
  let symmetry = 0
  const grey: number[] = []
  const hueBins = Array.from({ length: 24 }, () => ({ weight: 0, saturation: 0, count: 0 }))

  for (let index = 0; index < pixels.length; index += 4) {
    const pixelRed = pixels[index]
    const pixelGreen = pixels[index + 1]
    const pixelBlue = pixels[index + 2]
    red += pixelRed
    green += pixelGreen
    blue += pixelBlue
    grey.push(pixelRed * 0.299 + pixelGreen * 0.587 + pixelBlue * 0.114)
    const pixelHsl = rgbToHsl(pixelRed, pixelGreen, pixelBlue)
    if (pixelHsl.saturation > 0.08 && pixelHsl.lightness > 0.12 && pixelHsl.lightness < 0.94) {
      const bin = hueBins[Math.min(hueBins.length - 1, Math.floor(pixelHsl.hue / (360 / hueBins.length)))]
      bin.weight += pixelHsl.saturation * (1 - Math.abs(pixelHsl.lightness - 0.55) * 0.7)
      bin.saturation += pixelHsl.saturation
      bin.count += 1
    }
  }
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = y * size + x
      if (x) edge += Math.abs(grey[index] - grey[index - 1])
      if (y) edge += Math.abs(grey[index] - grey[index - size])
      if (x < size / 2) symmetry += Math.abs(grey[index] - grey[y * size + (size - 1 - x)])
    }
  }
  const count = pixels.length / 4
  const hsl = rgbToHsl(red / count, green / count, blue / count)
  const dominantIndex = hueBins.reduce((best, bin, index) => bin.weight > hueBins[best].weight ? index : best, 0)
  const dominantBin = hueBins[dominantIndex]
  const dominantCoverage = Math.min(1, dominantBin.count / (count * 0.08))
  const dominantSaturation = dominantBin.count ? (dominantBin.saturation / dominantBin.count) * dominantCoverage : 0
  return {
    hue: dominantSaturation > 0.1 ? (dominantIndex + 0.5) * (360 / hueBins.length) : hsl.hue,
    saturation: Math.max(hsl.saturation, dominantSaturation),
    lightness: hsl.lightness,
    edge: edge / (size * size * 2 * 255),
    symmetry: 1 - symmetry / (size * size * 0.5 * 255),
  }
}

export async function analyseInventory(
  tiles: Tile[],
  onProgress: (done: number, total: number) => void,
): Promise<Record<string, ImageFeatures>> {
  let cached: Record<string, ImageFeatures> = {}
  try {
    cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, ImageFeatures>
  } catch {
    cached = {}
  }

  const eligible = tiles.filter((tile) => tile.good > 0 && tile.photo)
  let done = 0
  for (const tile of eligible) {
    if (!cached[tile.id]) {
      try {
        cached[tile.id] = await extractFeatures(tile)
      } catch {
        // A missing photo should not prevent the rest of the collection being arranged.
      }
    }
    done += 1
    onProgress(done, eligible.length)
  }
  localStorage.setItem(CACHE_KEY, JSON.stringify(cached))
  return cached
}

function featureScore(feature: ImageFeatures, hueShift = 0) {
  // Hue provides the main chromatic sweep; luminance and geometry refine it.
  const shiftedHue = ((feature.hue + hueShift) % 360) / 360
  return shiftedHue + feature.lightness * 0.24 + feature.edge * 0.1 - feature.symmetry * 0.04
}

function selectDirectedTiles(ordered: Tile[], capacity: number, direction: ColourDirection) {
  const selected: Tile[] = []
  const counts = new Map<string, number>()
  const addFrom = (source: Tile[], target: number) => {
    let added = 0
    while (added < target) {
      let addedThisRound = false
      for (const tile of source) {
        if (added >= target) break
        const used = counts.get(tile.id) ?? 0
        if (used >= tile.good) continue
        selected.push(tile)
        counts.set(tile.id, used + 1)
        added += 1
        addedThisRound = true
      }
      if (!addedThisRound) break
    }
  }

  const dominant = ordered.filter((tile) => direction.dominantTileIds.has(tile.id))
  const secondary = ordered.filter((tile) => direction.secondaryTileIds.has(tile.id))
  addFrom(dominant, Math.round(capacity * direction.dominance / 100))
  addFrom(secondary, capacity - selected.length)
  addFrom(ordered, capacity - selected.length)
  return selected
}

export function createRandomArrangement(
  tiles: Tile[],
  rows: number,
  columns: number,
  direction?: ColourDirection,
  diversity = 100,
): Cell[] {
  const capacity = rows * columns
  const availableTiles = limitTilesForDiversity(tiles, capacity, diversity, direction)
  const selected: Tile[] = []
  const counts = new Map<string, number>()
  const addFrom = (source: Tile[], target: number) => {
    const pool: Tile[] = []
    for (const tile of source) {
      const available = tile.good - (counts.get(tile.id) ?? 0)
      for (let count = 0; count < available; count += 1) pool.push(tile)
    }
    for (let index = pool.length - 1; index > 0; index -= 1) {
      const targetIndex = Math.floor(Math.random() * (index + 1))
      ;[pool[index], pool[targetIndex]] = [pool[targetIndex], pool[index]]
    }
    for (const tile of pool.slice(0, target)) {
      selected.push(tile)
      counts.set(tile.id, (counts.get(tile.id) ?? 0) + 1)
    }
  }

  if (direction) {
    addFrom(availableTiles.filter((tile) => direction.dominantTileIds.has(tile.id)), Math.round(capacity * direction.dominance / 100))
    addFrom(availableTiles.filter((tile) => direction.secondaryTileIds.has(tile.id)), capacity - selected.length)
  }
  addFrom(availableTiles, capacity - selected.length)

  return Array.from({ length: capacity }, (_, index) => ({
    tileId: selected[index]?.id ?? null,
    rotation: Math.floor(Math.random() * 4) * 90,
  }))
}

export function createSmartArrangement(
  tiles: Tile[],
  features: Record<string, ImageFeatures>,
  rows: number,
  columns: number,
  variation = 0,
  direction?: ColourDirection,
  diversity = 100,
): Cell[] {
  const capacity = rows * columns
  // The golden-angle increment gives every generation a distinctly different
  // starting point without abandoning the underlying chromatic ordering.
  const hueShift = (variation * 137.508) % 360
  const ordered = limitTilesForDiversity(tiles
    .filter((tile) => tile.good > 0 && features[tile.id])
    .sort((a, b) => featureScore(features[a.id], hueShift) - featureScore(features[b.id], hueShift)), capacity, diversity, direction)

  // Use the broadest possible variety first, sampled across the whole colour range.
  const selected: Tile[] = direction
    ? selectDirectedTiles(ordered, capacity, direction)
    : (() => {
        const result: Tile[] = []
        const firstPass = Math.min(capacity, ordered.length)
        const used = new Set<string>()
        for (let index = 0; index < firstPass; index += 1) {
          const sourceIndex = Math.min(ordered.length - 1, Math.floor((index * ordered.length) / firstPass))
          const tile = ordered[sourceIndex]
          result.push(tile)
          used.add(tile.id)
        }
        for (const tile of ordered) {
          if (result.length >= capacity) break
          if (!used.has(tile.id)) result.push(tile)
        }
        let round = 1
        while (result.length < capacity && round < Math.max(...ordered.map((tile) => tile.good), 0)) {
          for (const tile of ordered) {
            if (result.length >= capacity) break
            if (tile.good > round) result.push(tile)
          }
          round += 1
        }
        return result
      })()
  selected.sort((a, b) => featureScore(features[a.id], hueShift) - featureScore(features[b.id], hueShift))
  if (variation % 2 === 0) selected.reverse()

  const result: Cell[] = Array.from({ length: capacity }, () => ({ tileId: null, rotation: 0 }))
  let selectionIndex = 0
  for (let row = 0; row < rows; row += 1) {
    for (let offset = 0; offset < columns; offset += 1) {
      const column = row % 2 === 0 ? offset : columns - 1 - offset
      const cellIndex = row * columns + column
      const tile = selected[selectionIndex]
      if (!tile) continue
      const dx = column - (columns - 1) / 2
      const dy = row - (rows - 1) / 2
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 180
      const rotation = ((Math.round(angle / 90) + variation) * 90) % 360
      result[cellIndex] = { tileId: tile.id, rotation }
      selectionIndex += 1
    }
  }
  return result
}
