import type { Cell, ImageFeatures, Tile } from './types'
import type { ColourDirection } from './smart'

export const patterns = ['waves', 'weave', 'patchwork', 'gradient', 'frames', 'diamonds', 'cross', 'spiral', 'arcade', 'fault',
  'windmill', 'scallops', 'hourglass', 'syncopation', 'portals',
  'eclipse', 'tartan', 'meander', 'atelier', 'dunes'] as const
export type Pattern = typeof patterns[number]

// Inventory numbers in role order. The first is the field. The next ones
// describe the line, corners or smaller motifs specific to that layout.
const schemes = {
  eclipse: [[28, 3, 5], [21, 10, 30], [5, 39, 3], [30, 13, 21], [10, 28, 5]],
  tartan: [[5, 18, 63], [21, 13, 2], [28, 18, 35], [3, 13, 7], [30, 18, 34]],
  meander: [[5, 3], [21, 18], [3, 10], [30, 28], [5, 39]],
  atelier: [[3, 18, 4, 21, 16], [5, 13, 31, 28, 35], [21, 18, 10, 3, 2], [30, 28, 32, 5, 15], [10, 18, 39, 30, 63]],
  dunes: [[21, 10, 3, 2], [5, 21, 30, 16], [28, 3, 10, 20], [13, 10, 21, 35], [5, 28, 21, 7]],
  windmill: [[28, 3, 2], [21, 10, 7], [5, 28, 63], [30, 13, 35], [5, 21, 20]],
  scallops: [[5, 31], [21, 5], [30, 21], [5, 3], [21, 28]],
  hourglass: [[21, 3, 34], [28, 5, 35], [10, 30, 2], [5, 13, 20], [3, 28, 7]],
  syncopation: [[18, 3, 16], [13, 21, 62], [28, 10, 39], [21, 5, 44], [30, 13, 32]],
  portals: [[3, 18, 5], [21, 10, 16], [30, 13, 31], [28, 39, 3], [5, 18, 32]],
  spiral: [[18, 3], [10, 21], [13, 30], [39, 5], [28, 3]],
  arcade: [[18, 5, 39], [13, 21, 10], [39, 3, 28], [28, 31, 32], [10, 4, 18]],
  fault: [[5, 21, 39], [3, 28, 18], [21, 30, 10], [13, 10, 62], [28, 5, 12]],
  waves: [[13, 3, 10], [5, 39], [21, 10], [3, 28], [5, 3]],
  weave: [[3, 10], [18, 28], [5, 13], [13, 21], [10, 28]],
  patchwork: [[5, 3, 32], [3, 10, 7], [21, 30, 2], [28, 5, 35], [5, 31, 15]],
  gradient: [[3, 44, 5, 31, 18], [39, 21, 28, 16, 18], [3, 21, 32, 13, 10], [39, 28, 13, 5, 18], [3, 30, 21, 5, 10]],
  frames: [[13, 18, 63, 3], [21, 13, 16, 2], [30, 28, 39, 35], [10, 18, 52, 3], [5, 13, 32, 34]],
  diamonds: [[5, 39, 63], [21, 10, 7], [30, 74, 16], [28, 3, 20], [5, 10, 31]],
  cross: [[5, 39], [21, 74], [30, 3], [30, 10], [5, 3]],
}

type Point = { index: number; turn: number }
type Section = { role: number; points: Point[] }

function layout(rows: number, columns: number, pattern: Pattern, variation: number) {
  const capacity = rows * columns
  const steps = Math.min(6, Math.ceil(Math.sqrt(capacity * .6)))
  const mirror = variation % 2 === 0
  const sections = new Map<number, Map<number, Point[]>>()
  function add(role: number, module: number, index: number, turn: number) {
    const modules = sections.get(role) ?? new Map<number, Point[]>()
    const points = modules.get(module) ?? []
    points.push({ index, turn })
    modules.set(module, points)
    sections.set(role, modules)
  }

  for (let index = 0; index < capacity; index++) {
    const x = index % columns, y = Math.floor(index / columns)
    const u = mirror ? columns - 1 - x : x
    const dx = 2 * x - columns + 1, dy = 2 * y - rows + 1
    const bx = Math.floor(x / 2), by = Math.floor(y / 2)
    const block = by * columns + bx
    const pinwheel = y % 2 ? 3 - x % 2 : x % 2
    const quadrant = dy < 0 ? (dx < 0 ? 0 : 1) : (dx < 0 ? 3 : 2)
    const edge = Math.min(x, columns - 1 - x, y, rows - 1 - y)
    const center = Math.max(Math.abs(dx), Math.abs(dy)) <= 1

    switch (pattern) {
      case 'eclipse': {
        // Two displaced discs. The exposed crescent swaps sides with each phase.
        const nx = dx / columns, ny = dy / rows
        const shift = mirror ? .44 : -.44
        const disc = nx * nx + ny * ny <= .86
        const shadow = (nx - shift) ** 2 + (ny + shift / 2) ** 2 <= .63
        add(!disc ? 0 : shadow ? 2 : 1, block, index, disc && !shadow ? quadrant : pinwheel)
        break
      }
      case 'tartan': {
        // Stripes share a pigment but turn at right angles. The intersections
        // get a separate design, like a darker overprint on cloth.
        const warp = (x + 2 + variation) % 3 === 0
        const weft = (y + 2 + Math.floor(variation / 2)) % 3 === 0
        const role = Number(warp) + Number(weft)
        add(role, role === 1 ? (warp ? x : columns + y) : block, index,
          role === 2 ? quadrant : warp ? 1 : weft ? 0 : pinwheel)
        break
      }
      case 'meander': {
        // A continuous square wave turns at alternating shoulders.
        const inset = Math.floor(rows / 4)
        const bottom = rows - 1 - inset
        const period = variation % 2 ? 3 : 2
        const span = Math.floor(u / period)
        const bend = u % period === 0 && u > 0
        const rail = span % 2 ? bottom : inset
        const ribbon = y === rail || (bend && y >= inset && y <= bottom)
        const upright = bend && y !== rail
        const turn = variation % 2 ? Number(upright) : upright ? (y % 2 ? 3 : 1) : x % 2
        add(Number(ribbon), span, index, ribbon ? turn : pinwheel + 2)
        break
      }
      case 'atelier': {
        // One full-height mullion and two transoms at different levels.
        const split = Math.floor(columns * .55)
        const left = u < split
        const sill = Math.floor(rows * (left ? .58 : .28))
        const bar = u === split || y === sill
        const pane = left ? (y < sill ? 0 : 2) : (y < sill ? 4 : 3)
        const divider = mirror ? columns - 1 - split : split
        const localX = x > divider ? (x - divider - 1) % 2 : x % 2
        const localY = (y < sill ? y : y - sill - 1) % 2
        add(bar ? 1 : pane, block, index, bar ? Number(u === split) : localY ? 3 - localX : localX)
        break
      }
      case 'dunes': {
        // Two independent ridges and a four-piece sun above the horizon.
        const phase = 2 * Math.PI * (u + .5) / columns
        const ridge = Math.round(rows * (.48 + .16 * Math.cos(phase)))
        const foreground = Math.round(rows * (.79 + .1 * Math.sin(phase)))
        const sunX = Math.max(0, Math.round(columns * .2 - 1))
        const sunY = Math.max(0, Math.round(rows * .24 - 1))
        const sun = u >= sunX && u < sunX + 2 && y >= sunY && y < sunY + 2 && rows >= 4 && columns >= 2
        const right = Number(mirror ? u === sunX : u !== sunX)
        const layer = y < ridge ? 0 : y < foreground ? 1 : 2
        add(sun ? 3 : layer, sun ? 0 : block, index,
          sun ? (y === sunY ? right : 3 - right) + 2 : layer === 1 ? Number(x < columns / 2) : pinwheel + 2)
        break
      }
      case 'windmill': {
        // Turn the same triangular sail through the four quadrants.
        const rise = Math.abs(dy) * columns
        const run = Math.abs(dx) * rows
        const blade = quadrant % 2 ? run >= rise : rise >= run
        const sail = blade === mirror
        add(center ? 2 : Number(sail), quadrant, index, center ? quadrant + 2 : quadrant + Number(sail))
        break
      }
      case 'scallops': {
        // Stagger semicircles by half a repeat on each course.
        const pair = x + (y + variation) % 2
        const band = (y + Math.floor(variation / 2)) % 3
        add(Number(band === 1), y * columns + Math.floor(pair / 2), index, pair % 2 + 2)
        break
      }
      case 'hourglass': {
        const upright = Math.abs(dy) * columns >= Math.abs(dx) * rows
        const cone = upright === mirror
        add(center ? 2 : Number(cone), Math.min(index, capacity - 1 - index), index,
          center ? quadrant : quadrant + Number(!upright))
        break
      }
      case 'syncopation': {
        // Short and long bars enter from opposite edges. A single tile caps each one.
        const rhythm = [2, 4, 1, 3, 4, 2, 5]
        const length = Math.floor(rows * rhythm[(x + variation) % rhythm.length] / 6)
        const depth = (x + variation) % 2 ? rows - 1 - y : y
        add(depth === length ? 2 : Number(depth < length), x, index,
          depth === length ? x % 2 : depth < length ? 1 + (x % 2) * 2 : 1)
        break
      }
      case 'portals': {
        // Three-sided frames open onto the bottom or side of the panel.
        const sideways = variation % 2 === 1
        const across = sideways ? y : x
        const width = sideways ? rows : columns
        const depth = sideways ? columns - 1 - x : y
        const jamb = Math.min(across, width - 1 - across)
        const arch = Math.min(jamb, depth)
        const role = arch === Math.floor((width - 1) / 2) ? 2 : arch % 2
        const turn = depth < jamb ? 0 : across * 2 < width ? 3 : 1
        add(role, arch, index, role === 2 ? pinwheel : turn + Number(sideways))
        break
      }
      case 'spiral': {
        // Break successive rings one cell below their top left corners
        // and bridge to the next ring, making a single winding path.
        const sx = variation % 2 ? columns - 1 - x : x
        const sy = variation % 4 >= 2 ? rows - 1 - y : y
        const bridge = sy === sx + 1 && sx < columns - 1 - sx && sy < rows - 1 - sx
        const path = (edge + Number(bridge)) % 2 === 0
        const side = y === edge ? 0 : x === columns - 1 - edge ? 1 : y === rows - 1 - edge ? 2 : 3
        add(Number(path), edge, index, bridge ? 0 : side)
        break
      }
      case 'arcade': {
        // Pairs of upright shafts carry four-tile capitals at alternating heights.
        const top = rows >= 5 && (bx + variation) % 2 === 0 ? 1 : 0
        const height = y - top
        const role = height < 0 || y === rows - 1 ? 2 : height < 2 ? 1 : 0
        const turn = role === 1 ? (height ? 3 - x % 2 : x % 2) + 2
          : role === 0 ? (x % 2 ? 1 : 3) : x % 2
        add(role, bx, index, turn)
        break
      }
      case 'fault': {
        // Two offset fields divided by a single stepped seam.
        const fraction = (y + .5) / rows
        const cut = Math.floor(columns * (variation % 3 ? .81 - .62 * fraction : 1 - fraction))
        const role = u === cut ? 2 : u < cut ? 0 : 1
        const turn = role === 2 ? Number(mirror) : (y + role) % 2 ? 3 - x % 2 : x % 2
        add(role, role === 2 ? y : block, index, turn)
        break
      }
      case 'waves': {
        if (variation % schemes.waves.length === 0) {
          const pivot = Math.floor((columns - 1) / 2)
          const ribbon = Math.abs(x - pivot) + y + 1
          add([1, 0, 0, 2][ribbon % 4], ribbon, index, Number(x > pivot))
          break
        }
        const phase = (u + Math.floor(variation / 2)) % 6
        const ribbon = y + Math.abs(phase - 3)
        const line = (ribbon + variation) % 3 === 0
        add(line ? 1 : 0, ribbon, index, line ? Number((phase < 3) !== mirror) : pinwheel)
        break
      }
      case 'weave': {
        const vertical = (bx + by + variation) % 2
        add(vertical, block * 2 + (vertical ? x : y) % 2, index, 1 - vertical)
        break
      }
      case 'patchwork': {
        const clipped = bx * 2 + 1 >= columns || by * 2 + 1 >= rows
        const jewel = Math.floor(columns / 2) % 2 && Math.floor(rows / 2) % 2
          && bx === Math.floor(columns / 4) && by === Math.floor(rows / 4)
        const accent = variation % 2 ? (bx + by) % 2 : Number(bx % 2 === 1 && by % 2 === 0)
        add(clipped ? 3 : jewel ? 2 : accent, block, index, clipped ? Number(x === columns - 1) : pinwheel)
        break
      }
      case 'gradient':
        add(0, u + y, index, mirror ? 1 : 0)
        break
      case 'frames': {
        const side = x === 0 || x === columns - 1
        const corner = side && (y === 0 || y === rows - 1)
        if (!edge) add(corner ? 2 : 1, Math.min(index, capacity - 1 - index), index,
          corner ? quadrant : y === 0 ? 0 : y === rows - 1 ? 2 : x === 0 ? 3 : 1)
        else if (center) add(3, 0, index, quadrant)
        else add(0, edge, index, variation % schemes.frames.length ? quadrant : 0)
        break
      }
      case 'diamonds':
      case 'cross': {
        // Normalised distances keep both diagonals continuous on long floors.
        const ax = Math.abs(dx) / Math.max(1, columns - 1)
        const ay = Math.abs(dy) / Math.max(1, rows - 1)
        const diamond = pattern === 'diamonds'
        const distance = diamond ? ax + ay - 1 : ax - ay
        const halfWidth = 1 / Math.max(1, Math.min(rows, columns) - 1)
        const line = distance > -halfWidth + 1e-8 && distance <= halfWidth + 1e-8
        const role = diamond && center ? 2 : line ? 1 : 0
        add(role, Math.min(index, capacity - 1 - index), index,
          role === 1 ? quadrant + Number(!diamond) : role === 2 ? quadrant : pinwheel)
        break
      }
    }
  }

  // Keep modules together when the user asks for extra designs. Split the
  // largest remaining section first, preferring joins between modules.
  const groups = [...sections].map(([role, modules]) => ({
    role, modules: [...modules].sort(([a], [b]) => a - b).map(([, points]) => points),
  }))
  return { groups, steps }
}

type Group = ReturnType<typeof layout>['groups'][number]

function divide(groups: Group[], target: number): Section[] {
  const length = (group: Group) => group.modules.reduce((n, points) => n + points.length, 0)
  while (groups.length < target) {
    const largest = groups.reduce((a, b) => length(a) >= length(b) ? a : b)
    if (length(largest) < 2) break
    const parts = largest.modules
    if (parts.length === 1) parts.push(parts[0].splice(Math.ceil(parts[0].length / 2)))
    groups.push({ role: largest.role, modules: parts.splice(Math.ceil(parts.length / 2)) })
  }
  return groups.map(({ role, modules }) => ({ role, points: modules.flat() }))
}

// V1 is part of the public URL contract. Keep its scoring and schemes stable.
type StockTile = Pick<Tile, 'id' | 'good'>
type Score = Pick<ImageFeatures, 'hue' | 'saturation' | 'lightness' | 'edge'>
export function createSmartArrangement(
  tiles: StockTile[], features: Record<string, Score>, rows: number, columns: number,
  variation = 0, direction?: ColourDirection, diversity?: number,
  pattern: Pattern = patterns[variation % patterns.length],
): Cell[] {
  const capacity = rows * columns
  const available = tiles.filter(tile => tile.good && features[tile.id])
  if (!available.length) throw new Error('No tile photos available')
  const { groups, steps } = layout(rows, columns, pattern, variation)
  const gradient = pattern === 'gradient'
  const automatic = gradient ? steps : groups.length
  const custom = diversity !== undefined && !direction
  const target = Math.min(available.length, direction || diversity === undefined ? automatic
    : Math.max(1, Math.round(capacity * diversity / 100)))
  const scheme = schemes[pattern][variation % schemes[pattern].length]
  const sections = divide(groups, gradient ? 1 : target)
  if (gradient) {
    const order = sections.pop()!.points
    for (let i = 0; i < target; i++) {
      sections.push({ role: i, points: order.slice(Math.round(i * capacity / target), Math.round((i + 1) * capacity / target)) })
    }
  } else sections.sort((a, b) => b.points.length - a.points.length)

  const result: Cell[] = Array.from({ length: capacity }, () => ({ tileId: null, rotation: 0 }))
  const counts = new Map<string, number>()
  const total = (ids: Set<string>) => available.reduce((n, t) => n + (ids.has(t.id) ? t.good : 0), 0)
  const dominant = direction?.dominantTileIds ?? new Set<string>()
  const secondary = direction?.secondaryTileIds ?? new Set<string>()
  const goal = Math.round(capacity * (direction?.dominance ?? 0) / 100)
  const primaryCount = Math.min(total(dominant), Math.max(goal, capacity - total(secondary)))
  const secondaryCount = Math.min(total(secondary), capacity - primaryCount)
  const quotas = [primaryCount, secondaryCount, capacity - primaryCount - secondaryCount]
  const family = (tile: StockTile) => dominant.has(tile.id) ? 0 : secondary.has(tile.id) ? 1 : 2
  let left = capacity

  for (const { role, points } of sections) {
    const progress = role / Math.max(1, target - 1)
    const lightness = gradient ? .38 + .51 * progress : role === 0 ? .78 : .51
    const tone = (variation * 137.508 + (gradient ? progress * 90 : role * 35)) % 360
    const preferred = gradient ? scheme[Math.round(progress * (scheme.length - 1))]
      : scheme[role] ?? (pattern === 'patchwork' ? 18 : undefined)
    let offset = 0
    while (offset < points.length) {
      const remaining = points.length - offset
      const need = custom ? Math.max(0, target - counts.size) : 0
      let best = Infinity
      let chosen: StockTile | undefined
      let copies = 0
      for (const tile of available) {
        const used = counts.get(tile.id) ?? 0
        const kind = family(tile)
        const size = Math.min(remaining, tile.good - used, quotas[kind], left - need + (used ? 0 : 1))
        if (size <= 0) continue
        const f = features[tile.id]
        const delta = Math.abs(f.hue - tone)
        const color = Math.min(delta, 360 - delta) / 180 * f.saturation
        const fit = 1 - size / remaining
        const id = Number(tile.id.slice(-3))
        const match = id === preferred && (!gradient || !used)
        const reserved = scheme.includes(id) && !match
        const repetition = custom ? (need ? (used ? 15 : 0) : (used ? 0 : 30)) : used ? 3 : 0
        const palette = direction ? (kind === role % 2 ? 0 : 2) : repetition
        const score = fit * (custom ? 24 : 42) + Math.abs(f.lightness - lightness) * (gradient ? 18 : 3)
          + color + (role === 0 ? f.edge : -f.edge) * 2
          + palette + (reserved && !custom ? 4 : 0)
          + (id === 74 && !match ? 3 : 0) - (match ? 6 : 0)
        if (score < best) { best = score; chosen = tile; copies = size }
      }
      if (!chosen) return result
      counts.set(chosen.id, (counts.get(chosen.id) ?? 0) + copies)
      quotas[family(chosen)] -= copies
      left -= copies
      for (let i = 0; i < copies; i++) {
        const { index, turn } = points[offset++]
        const reverseStripe = chosen.id === 'tile-039' && (pattern === 'diamonds' || pattern === 'cross')
        result[index] = { tileId: chosen.id, rotation: (turn + Number(reverseStripe)) % 4 * 90 }
      }
    }
  }
  if (gradient) {
    const order = sections.flatMap(section => section.points)
    const sorted = order.map(({ index }) => result[index]).sort((a, b) =>
      features[a.tileId!].lightness - features[b.tileId!].lightness)
    order.forEach(({ index }, i) => { result[index] = sorted[i] })
  }
  return result
}
