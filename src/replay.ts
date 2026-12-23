import { createSmartArrangement, patterns, type Pattern } from './composition.ts'
import { catalogue } from './data/generator-v1.ts'
import type { PaletteColor } from './data/palette'
import type { Cell } from './types'

export const MIN_SIZE = 1
export const MAX_SIZE = 24
export type EdgePreview = { rotations: number[]; count: number; percent: number }
export interface Recipe {
  style: Pattern
  variation: number | 'studio'
  rows: number
  columns: number
  mode: 'auto' | 'colour' | 'diversity'
  designs: number
  dominant: PaletteColor
  secondary: PaletteColor
  dominance: number
}
// The sliders can change without regenerating the tiles on screen.
export type Applied = { mode: 'auto' } | { mode: 'diversity'; designs: number }
  | { mode: 'colour'; dominant: PaletteColor; secondary: PaletteColor; dominance: number }
export const DEFAULT_GROUT = 1
export interface Composition extends Recipe {
  grout: number
  applied?: Applied
  cells: Cell[]
  match: EdgePreview | null
}

const tileId = (id: number) => 'tile-' + String(id).padStart(3, '0')
const stock = catalogue.map(([id, good, family]) => ({ id: tileId(id), good, family }))
export const maxDesigns = (capacity: number) => Math.min(stock.length, capacity)
const defaultDesigns = (capacity: number) => Math.min(maxDesigns(capacity), Math.max(1, Math.round(capacity / 4)))
const scores = Object.fromEntries(catalogue.map(([id, , , hue, saturation, lightness, edge]) =>
  [tileId(id), { hue, saturation, lightness, edge }]))
const limits = new Map(stock.map(tile => [tile.id, tile.good]))
const familyIds = (colour: PaletteColor) => new Set(stock.filter(t => t.family === colour).map(t => t.id))

// The workshop's opening layout is hand composed, independent of Smart variations.
function studio(): Cell[] {
  return Array.from({ length: 36 }, (_, i) => {
    const x = i % 6, y = Math.floor(i / 6)
    const side = x === 0 || x === 5
    const end = y === 0 || y === 5
    if (side && end) return { tileId: 'tile-063', rotation: 0 }
    if (side || end) return { tileId: 'tile-018', rotation: side ? 90 : 0 }
    return { tileId: 'tile-005', rotation: y % 2 ? (x % 2 ? 0 : 90) : (x % 2 ? 270 : 180) }
  })
}

export function generateV1(recipe: Recipe): Cell[] {
  const { rows, columns, style, variation, mode, dominant, secondary, dominance, designs } = recipe
  if (variation === 'studio') return studio()
  const direction = mode === 'colour' ? {
    dominantTileIds: familyIds(dominant), secondaryTileIds: familyIds(secondary), dominance,
  } : undefined
  return createSmartArrangement(stock, scores, rows, columns, variation, direction,
    mode === 'diversity' ? 100 * designs / (rows * columns) : undefined, style)
}

const turn = (angle: number) => (angle / 90 % 4 + 4) % 4
const digits = (n: number) => n.toString(36).padStart(2, '0')
const cellCode = (cell: Cell) => cell.tileId ? digits(Number(cell.tileId.slice(5)) * 4 + turn(cell.rotation)) : '00'

// Sparse edits are pairs of position and replacement. Switch to a flat grid
// when it costs less. Undo stores only the pre-match quarter turns.
function edits(state: Composition, base: Cell[]) {
  const grid = state.cells.map(cellCode)
  const changes = grid.map((code, i) => code === cellCode(base[i]) ? '' : digits(i) + code).join('')
  let data = ''
  if (changes) {
    if (grid.every(code => code === '00')) data = 'empty'
    else data = changes.length < grid.length * 2 ? 'e' + changes : 'g' + grid.join('')
  }
  if (state.match?.count) data += '.' + state.match.percent + '.' + state.match.rotations.map(turn).join('')
  return data ? '#' + data : ''
}

export function encodeComposition(state: Composition): string {
  const { style, variation, rows, columns, mode, designs, dominant, secondary, dominance } = state
  const size = rows === 6 && columns === 6 ? '' : '/' + rows + 'x' + columns
  const params = new URLSearchParams()
  const palette = [dominant, secondary, dominance].join('.')
  if (mode === 'colour') params.set('colour', palette)
  if (mode === 'diversity') params.set('designs', String(designs))
  // Compare against the last generated board, even with unapplied settings.
  const base = state.cells.some(cell => cell.tileId) ? state.applied : undefined
  if (base?.mode === 'auto' && mode !== 'auto') params.set('base', 'auto')
  if (base?.mode === 'diversity' && (mode !== 'diversity' || base.designs !== designs)) {
    params.set('baseDesigns', String(base.designs))
  }
  if (base?.mode === 'colour') {
    const original = [base.dominant, base.secondary, base.dominance].join('.')
    if (mode !== 'colour' || original !== palette) params.set('baseColour', original)
  }
  if (state.grout !== DEFAULT_GROUT) params.set('grout', String(state.grout))
  const query = params.size ? '?' + params : ''
  return '/' + style + '/' + variation + size + query + edits(state, generateV1({ ...state, ...base }))
}

function inRange(value: string, min: number, max: number, step = 1) {
  return /^\d+$/.test(value) && +value >= min && +value <= max && +value % step === 0
}

function parsePalette(value: string) {
  const parts = value.split('.')
  const dominant = parts[0] as PaletteColor, secondary = parts[1] as PaletteColor
  if (parts.length !== 3 || !familyIds(dominant).size || !familyIds(secondary).size || dominant === secondary
    || !inRange(parts[2], 20, 80, 5)) return null
  return { dominant, secondary, dominance: +parts[2] }
}

function applyEdits(cells: Cell[], data: string) {
  if (!data) return true
  if (data === 'empty') {
    for (const cell of cells) { cell.tileId = null; cell.rotation = 0 }
    return true
  }
  const sparse = data.startsWith('e')
  if (!/^[eg][0-9a-z]+$/.test(data) || (sparse
    ? (data.length - 1) % 4 !== 0 : data.length !== cells.length * 2 + 1)) return false
  let last = -1
  for (let i = 1; i < data.length; i += 2) {
    const index = sparse ? parseInt(data.slice(i, i + 2), 36) : last + 1
    if (index <= last || index >= cells.length) return false
    last = index
    if (sparse) i += 2
    const value = parseInt(data.slice(i, i + 2), 36)
    cells[index] = { tileId: value ? tileId(value >> 2) : null, rotation: value % 4 * 90 }
  }
  const counts = new Map<string, number>()
  for (const cell of cells) {
    if (!cell.tileId) continue
    const count = (counts.get(cell.tileId) ?? 0) + 1
    if (count > (limits.get(cell.tileId) ?? 0)) return false
    counts.set(cell.tileId, count)
  }
  return true
}

// An omitted version always means v1. New generators must opt in via ?v=...
export function decodeComposition(path: string): Composition | null {
  if (!/^\/[a-z]/.test(path) || path.length > 2000) return null
  const url = new URL(path, 'https://workshop.invalid')
  const route = /^\/([a-z]+)\/(studio|\d+)(?:\/(\d+)x(\d+))?\/?$/.exec(url.pathname)
  if (!route) return null
  const [, name, run, height = '6', width = '6'] = route
  const style = name as Pattern
  if (!patterns.includes(style) || !inRange(height, MIN_SIZE, MAX_SIZE) || !inRange(width, MIN_SIZE, MAX_SIZE)) return null
  if (run === 'studio' ? style !== 'frames' || height !== '6' || width !== '6' : !inRange(run, 0, 999999999)) return null
  const params = url.searchParams
  const custom = params.has('designs') || params.has('diversity')
  if ((params.get('v') ?? '1') !== '1' || (params.has('colour') && custom)) return null
  const joint = params.get('grout') ?? String(DEFAULT_GROUT)
  if (!/^(?:[012]|[01]\.5)$/.test(joint)) return null
  const grout = Number(joint)
  const capacity = +height * +width
  // V1 percentage links and direct counts resolve to the same generator target.
  function target(count: string | null, percentage: string | null) {
    if (count !== null) return percentage === null && inRange(count, 1, maxDesigns(capacity)) ? +count : null
    if (percentage === null) return defaultDesigns(capacity)
    return inRange(percentage, 10, 100, 5)
      ? Math.min(maxDesigns(capacity), Math.max(1, Math.round(+percentage * capacity / 100))) : null
  }
  const designs = target(params.get('designs'), params.get('diversity'))
  const palette = parsePalette(params.get('colour') ?? 'green.neutral.60')
  if (!palette || !designs) return null
  const recipe: Recipe = { style, variation: run === 'studio' ? run : +run, rows: +height, columns: +width,
    mode: params.has('colour') ? 'colour' : custom ? 'diversity' : 'auto',
    designs, ...palette }
  let applied: Applied | undefined
  if (params.has('base')) {
    if (params.get('base') !== 'auto') return null
    applied = { mode: 'auto' }
  }
  if (params.has('baseColour')) {
    const previous = parsePalette(params.get('baseColour')!)
    if (applied || !previous) return null
    applied = { mode: 'colour', ...previous }
  }
  if (params.has('baseDesigns') || params.has('baseDiversity')) {
    const previous = target(params.get('baseDesigns'), params.get('baseDiversity'))
    if (applied || !previous) return null
    applied = { mode: 'diversity', designs: previous }
  }
  const cells = generateV1({ ...recipe, ...applied })
  const parts = url.hash.slice(1).split('.')
  if (![1, 3].includes(parts.length) || !applyEdits(cells, parts[0])) return null
  let match = null
  if (parts.length === 3) {
    const [, percent, undo] = parts
    if (!inRange(percent, 0, 100) || undo.length !== cells.length || !/^[0-3]+$/.test(undo)) return null
    const rotations = Array.from(undo, n => +n * 90)
    const count = cells.filter((cell, i) => cell.tileId && cell.rotation !== rotations[i]).length
    if (count) match = { rotations, percent: +percent, count }
  }
  return { ...recipe, grout, cells, match, ...(applied && { applied }) }
}
