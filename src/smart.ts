import type { Cell, ImageFeatures, Tile } from './types'
import { tileImage } from './data/inventory'

const CACHE_KEY = 'tile-image-features-v3'

export type ColourDirection = {
  dominantTileIds: Set<string>
  secondaryTileIds: Set<string>
  dominance: number
}

function limitTilesForDiversity(tiles: Tile[], capacity: number, diversity: number) {
  const eligible = tiles.filter(tile => tile.good > 0)
  const target = Math.max(1, Math.round(capacity * diversity / 100))
  let stock = 0
  return eligible.filter((tile, index) => {
    if (index >= target && stock >= capacity) return false
    stock += tile.good
    return true
  })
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
  // Sample clockwise so rotations only change the side index. Average
  // short segments to reduce sensitivity to chips and photographic noise.
  const borders = [0, 1, 2, 3].map(side => Array.from({ length: 8 }, (_, segment) => {
    let sum = 0
    for (let x = segment * 4; x < segment * 4 + 4; x++) {
      const opposite = size - 1 - x
      const index = [x, x * size + size - 1, (size - 1) * size + opposite, opposite * size][side]
      sum += grey[index]
    }
    return sum / 4
  }))
  const count = pixels.length / 4
  const hsl = rgbToHsl(red / count, green / count, blue / count)
  const dominantIndex = hueBins.reduce((best, bin, index) => bin.weight > hueBins[best].weight ? index : best, 0)
  const dominantBin = hueBins[dominantIndex]
  const dominantCoverage = Math.min(1, dominantBin.count / (count * 0.08))
  const dominantSaturation = dominantBin.count ? (dominantBin.saturation / dominantBin.count) * dominantCoverage : 0
  return {
    borders,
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

export function createRandomArrangement(
  tiles: Tile[],
  rows: number,
  columns: number,
  direction?: ColourDirection,
  diversity = 100,
): Cell[] {
  const capacity = rows * columns
  const availableTiles = direction ? tiles : limitTilesForDiversity(tiles, capacity, diversity)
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
    addFrom(availableTiles.filter((tile) => direction.dominantTileIds.has(tile.id)), capacity - selected.length)
  }
  addFrom(availableTiles, capacity - selected.length)
  if (direction) {
    for (let i = selected.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[selected[i], selected[j]] = [selected[j], selected[i]]
    }
  }

  return Array.from({ length: capacity }, (_, index) => ({
    tileId: selected[index]?.id ?? null,
    rotation: Math.floor(Math.random() * 4) * 90,
  }))
}

export const patterns = ['waves', 'weave', 'patchwork', 'gradient', 'frames', 'diamonds', 'cross'] as const
export type Pattern = typeof patterns[number]

function patternGroups(rows: number, columns: number, pattern: Pattern, variation: number) {
  const capacity = rows * columns
  const groups = new Map<string, { band: number; indices: number[]; turns: number[] }>()
  const flip = variation % 2 === 0
  for (let index = 0; index < capacity; index++) {
    const x = index % columns
    const y = Math.floor(index / columns)
    const u = flip ? columns - 1 - x : x
    const bx = Math.floor(u / 2)
    const by = Math.floor(y / 2)
    let band: number
    let key: string
    let turn: number
    if (pattern === 'waves') {
      // Continuous zigzag ribbons, changing direction every three columns.
      const phase = (u + variation) % 6
      band = y + Math.abs(phase - 3)
      key = String(band)
      turn = phase < 3 ? 0 : 1
    } else if (pattern === 'weave') {
      const vertical = (bx + by) % 2
      band = vertical
      key = vertical ? 'v-' + u + '-' + by : 'h-' + y + '-' + bx
      turn = vertical
    } else if (pattern === 'patchwork') {
      // Stagger the joins between courses of tiny pinwheels.
      const shifted = u + by % 2
      band = by * (columns + 1) + Math.floor(shifted / 2)
      key = String(band)
      turn = y % 2 ? 3 - shifted % 2 : shifted % 2
    } else if (pattern === 'gradient') {
      band = u + y
      key = String(band)
      turn = flip ? 1 : 0
    } else {
      const dx = 2 * x - columns + 1
      const dy = 2 * y - rows + 1
      const ax = Math.abs(dx), ay = Math.abs(dy)
      band = Math.floor((pattern === 'frames' ? Math.max(ax, ay)
        : pattern === 'diamonds' ? ax + ay : Math.abs(ax - ay)) / 2)
      const opposite = capacity - 1 - index
      const quarter = x * columns + columns - 1 - y
      key = String(rows === columns && pattern !== 'cross'
        ? Math.min(index, opposite, quarter, capacity - 1 - quarter) : Math.min(index, opposite))
      turn = Math.floor(Math.atan2(dy, dx) * 2 / Math.PI) + 4
    }
    const group = groups.get(key) ?? { band, indices: [], turns: [] }
    group.indices.push(index)
    group.turns.push((turn + variation) % 4)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => a.band - b.band)
}

export function createSmartArrangement(
  tiles: Tile[],
  features: Record<string, ImageFeatures>,
  rows: number,
  columns: number,
  variation = 0,
  direction?: ColourDirection,
  diversity = 100,
  pattern: Pattern = patterns[variation % patterns.length],
): Cell[] {
  const capacity = rows * columns
  const hue = variation * 137.508 % 360
  const available = tiles.filter(tile => tile.good && features[tile.id])
  if (!available.length) throw new Error('No tile photos available')
  const target = Math.min(available.length, Math.max(1, Math.round(capacity * diversity / 100)))
  const dominantGoal = Math.round(capacity * (direction?.dominance ?? 0) / 100)
  let dominantUsed = 0

  const result: Cell[] = Array.from({ length: capacity }, () => ({ tileId: null, rotation: 0 }))
  const counts = new Map<string, number>()
  let left = capacity
  const groups = patternGroups(rows, columns, pattern, variation)
  for (const { indices: group, turns, band } of groups) {
    const progress = band / Math.max(1, columns + rows - 2)
    const gradient = pattern === 'gradient'
    const accent = gradient ? progress < (direction?.dominance ?? 50) / 100 : band % 2 === 0
    const tone = (hue + (gradient ? progress * 130 : pattern === 'patchwork' ? band * 47 : accent ? 0 : 155)) % 360
    const lightness = gradient ? .38 + progress * .48 : accent ? .52 : .79
    let offset = 0
    while (offset < group.length) {
      // Reserve a slot for every design still needed by the diversity slider.
      const need = direction ? 0 : Math.max(0, target - counts.size)
      let best = Infinity
      let chosen: Tile | undefined
      let copies = 0
      for (const tile of available) {
        const used = counts.get(tile.id) ?? 0
        const dominant = !!direction?.dominantTileIds.has(tile.id)
        const quota = dominant ? dominantGoal - dominantUsed : left - (dominantGoal - dominantUsed)
        const size = Math.min(group.length - offset, tile.good - used,
          need ? left - need + (used ? 0 : 1) : left, quota > 0 ? quota : left)
        if (size <= 0) continue
        const f = features[tile.id]
        const palettePenalty = direction
          ? (!dominant && !direction.secondaryTileIds.has(tile.id) ? 200 : quota <= 0 ? 100 : dominant === accent ? 0 : 20)
          : (!need && !used ? 100 : 0)
        const score = palettePenalty - Math.min(size, 4) * 4 + used / capacity * 2
          + hueDistance(f.hue, tone) * Math.max(.18, f.saturation)
          + Math.abs(f.lightness - lightness) * (gradient ? 6 : 2)
          + (accent ? -f.edge * 3 : 1 - f.symmetry)
        if (score < best) { best = score; chosen = tile; copies = size }
      }
      if (!chosen) return result
      counts.set(chosen.id, (counts.get(chosen.id) ?? 0) + copies)
      if (direction?.dominantTileIds.has(chosen.id)) dominantUsed += copies
      left -= copies
      for (let i = 0; i < copies; i++, offset++) {
        result[group[offset]] = { tileId: chosen.id, rotation: turns[offset] * 90 }
      }
    }
  }
  if (pattern === 'gradient') {
    // Stock and diversity constraints can introduce tonal jumps late in the
    // pass. Reorder the chosen tiles without changing their quantities.
    const order = groups.flatMap(group => group.indices)
    const sorted = order.map(index => result[index]).sort((a, b) =>
      features[a.tileId!].lightness - features[b.tileId!].lightness)
    order.forEach((index, i) => { result[index] = sorted[i] })
  }
  return result
}

function hueDistance(a: number, b: number) {
  const delta = Math.abs(a - b)
  return Math.min(delta, 360 - delta) / 180
}

export function suggestMoves(cells: Cell[], columns: number, focus: number | null,
  stock: Tile[], features: Record<string, ImageFeatures>) {
  const moves: { index: number; tile: Tile; rotation: number; reason: 'centre' | 'alternate' | 'balance' | 'turn' | 'echo' | 'contrast' }[] = []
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

  // Neighbours traverse the shared edge in reverse. Compare all four
  // orientations and prefer ones where dark and light markings line up.
  function bestRotation(tile: Tile) {
    const seams = near.flatMap(i => {
      const cell = cells[i]
      const other = features[cell.tileId!]
      if (!other) return []
      const side = i % columns === index % columns ? (i < index ? 0 : 2) : (i < index ? 3 : 1)
      const facing = (side + 6 - Math.round(cell.rotation / 90) % 4) % 4
      return [{ side, samples: other.borders[facing] }]
    })
    let rotation = anchor.rotation % 360
    let best = Infinity
    for (let turn = 0; turn < 4 && seams.length; turn++) {
      let error = 0
      for (const { side, samples } of seams) {
        const edge = features[tile.id].borders[(side + 4 - turn) % 4]
        error += edge.reduce((total, value, i) => total + Math.abs(value - samples[samples.length - 1 - i]), 0)
      }
      if (error < best) { best = error; rotation = turn * 90 }
    }
    return rotation
  }

  const candidates = stock.filter(t => features[t.id] && t.id !== anchor.tileId)
  for (const reason of ['echo', 'contrast'] as const) {
    const score = (tile: Tile) => {
      const f = features[tile.id]
      return references.reduce((total, reference) => {
        const difference = hueDistance(reference.hue, f.hue) * Math.min(reference.saturation, f.saturation)
          + Math.abs(reference.lightness - f.lightness)
        return total + (reason === 'echo' ? difference + Math.abs(reference.edge - f.edge) : -difference)
      }, 0)
    }
    const tile = candidates.sort((a, b) => score(a) - score(b)).find(t => !moves.some(m => m.tile === t))
    if (tile) moves.push({ index, tile, rotation: bestRotation(tile), reason })
  }
  return moves
}
