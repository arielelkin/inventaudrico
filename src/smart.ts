import { joint, readEdges } from './edges'
import type { Cell, ImageFeatures, Tile } from './types'
import { tileImage } from './data/inventory'

const CACHE_KEY = 'tile-image-features-v4'

export type ColourDirection = {
  dominantTileIds: Set<string>
  secondaryTileIds: Set<string>
  dominance: number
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
  context.drawImage(image, 0, 0, size, size)
  const profiles = readEdges(context.getImageData(0, 0, size, size).data, size)
  return {
    profiles,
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

export { createSmartArrangement, patterns, type Pattern } from './composition'

function hueDistance(a: number, b: number) {
  const delta = Math.abs(a - b)
  return Math.min(delta, 360 - delta) / 180
}

export function suggestMoves(cells: Cell[], columns: number, focus: number | null,
  stock: Tile[], features: Record<string, ImageFeatures>) {
  const moves: { index: number; tile: Tile; rotation: number; reason: 'centre' | 'alternate' | 'balance' | 'turn' | 'echo' | 'contrast' | 'joinEdges' }[] = []
  const rows = cells.length / columns
  const fixed = focus !== null && !cells[focus]?.tileId ? focus : null
  const filled = cells.flatMap((cell, i) => cell.tileId ? [i] : [])
  const distance = (a: number, b: number) =>
    Math.abs(a % columns - b % columns) + Math.abs(Math.floor(a / columns) - Math.floor(b / columns))
  if (!filled.length) {
    const index = fixed ?? Math.floor(rows / 2) * columns + Math.floor(columns / 2)
    const tile = stock.filter(t => t.good >= 4).sort((a, b) => (features[b.id]?.edge ?? 0) - (features[a.id]?.edge ?? 0))[0]
    if (tile) moves.push({ index, tile, rotation: 0, reason: 'centre' })
    return moves
  }
  if (focus !== null) filled.sort((a, b) => distance(a, focus) - distance(b, focus))
  for (const i of filled) {
    const source = cells[i]
    const tile = stock.find(t => t.id === source.tileId)
    if (!tile) continue
    const opposite = cells.length - i - 1
    const quarter = i % columns * columns + columns - 1 - Math.floor(i / columns)
    if (!cells[opposite].tileId && (fixed === null || fixed === opposite))
      moves.push({ index: opposite, tile, rotation: (source.rotation + 180) % 360, reason: 'balance' })
    if (rows === columns && !cells[quarter].tileId && (fixed === null || fixed === quarter))
      moves.push({ index: quarter, tile, rotation: (source.rotation + 90) % 360, reason: 'turn' })
    if (moves.length) break
  }
  const empty = cells.flatMap((cell, i) => cell.tileId ? [] : [i])
  const index = fixed ?? empty.sort((a, b) => distance(a, filled[0]) - distance(b, filled[0]))[0]
  if (index === undefined) return moves
  const near = filled.filter(i => distance(index, i) === 1)
  // Extend A–B–A along an existing row or column, without wrapping at an edge.
  for (const i of near) {
    const beyond = 2 * i - index
    const repeat = cells[beyond]
    if (!repeat?.tileId || repeat.tileId === cells[i].tileId || distance(i, beyond) !== 1) continue
    const tile = stock.find(t => t.id === repeat.tileId)
    if (tile) {
      moves.unshift({ index, tile, rotation: repeat.rotation % 360, reason: 'alternate' })
      break
    }
  }
  const anchor = cells[near[0] ?? filled[0]]
  const references = (near.length ? near : [filled[0]])
    .map(i => features[cells[i].tileId!]).filter(Boolean)
  if (!references.length) return moves

  // Compare every available design with all occupied neighbours.
  const seams = near.flatMap(i => {
    const cell = cells[i]
    const other = features[cell.tileId!]
    if (!other) return []
    const side = i % columns === index % columns ? (i < index ? 0 : 2) : (i < index ? 3 : 1)
    const facing = (side + 6 - Math.round(cell.rotation / 90) % 4) % 4
    return [{ side, samples: other.profiles[facing] }]
  })
  const ranked = stock.filter(tile => features[tile.id]).map(tile => {
    let rotation = anchor.rotation % 360
    let best = Infinity
    for (let turn = 0; turn < 4 && seams.length; turn++) {
      const error = seams.reduce((sum, { side, samples }) => sum +
        joint(features[tile.id].profiles[(side + 4 - turn) % 4], samples), 0)
      if (error < best) { best = error; rotation = turn * 90 }
    }
    return { tile, rotation, best }
  }).sort((a, b) => a.best - b.best)
  const closest = ranked[0]
  if (seams.length && closest && !moves.some(m => m.index === index &&
    m.tile === closest.tile && m.rotation === closest.rotation)) {
    moves.push({ index, tile: closest.tile, rotation: closest.rotation, reason: 'joinEdges' })
  }

  const candidates = ranked.filter(c => c.tile.id !== anchor.tileId)
  for (const reason of ['echo', 'contrast'] as const) {
    const score = (tile: Tile) => {
      const f = features[tile.id]
      return references.reduce((total, reference) => {
        const difference = hueDistance(reference.hue, f.hue) * Math.min(reference.saturation, f.saturation)
          + Math.abs(reference.lightness - f.lightness)
        return total + (reason === 'echo' ? difference + Math.abs(reference.edge - f.edge) : -difference)
      }, 0)
    }
    const pick = candidates.sort((a, b) => score(a.tile) - score(b.tile)).find(c => !moves.some(m => m.tile === c.tile))
    if (pick) moves.push({ index, tile: pick.tile, rotation: pick.rotation, reason })
  }
  return moves
}
