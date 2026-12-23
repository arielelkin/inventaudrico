import type { Cell, ImageFeatures } from './types'

// Clockwise profiles. Sample two depths, so a line's movement toward
// the joint is visible as well as its colour at the joint.
export function readEdges(pixels: Uint8ClampedArray, size: number) {
  return [0, 1, 2, 3].map(side => {
    const samples: number[] = []
    for (let x = 0; x < size; x += 2) {
      for (const depth of [1, 4]) {
        for (let c = 0; c < 3; c++) {
          let sum = 0
          for (const u of [x, x + 1]) for (const v of [depth, depth + 1]) {
            const a = size - 1 - u, b = size - 1 - v
            const index = [v * size + u, u * size + b, b * size + a, a * size + v][side]
            sum += pixels[4 * index + c]
          }
          samples.push(Math.round(sum / 4))
        }
      }
    }
    return samples
  })
}

export function joint(a: number[], b: number[]) {
  let cost = 0
  for (let i = 0; i < a.length; i += 6) {
    const j = b.length - 6 - i
    for (let c = 0; c < 3; c++) {
      const x = a[i + c], y = b[j + c]
      // Extrapolate toward the seam, then compare transitions along it.
      const slope = x - a[i + c + 3] - y + b[j + c + 3]
      cost += Math.abs(x - y + .35 * slope)
      if (i) cost += .55 * Math.abs(x - a[i + c - 6] - y + b[j + c + 6])
    }
  }
  return cost * 2 / a.length
}

export function matchEdges(cells: Cell[], columns: number, features: Record<string, ImageFeatures>) {
  const edges = cells.map(cell => cell.tileId ? features[cell.tileId]?.profiles : undefined)
  const turns = cells.map(cell => (Math.round(cell.rotation / 90) % 4 + 4) % 4)
  const byTile = new Map<string, number[]>()
  const seams: { a: number; b: number; costs: number[] }[] = []
  const touching = cells.map(() => [] as number[])
  const cache = new Map<string, number[]>()
  function connect(a: number, b: number, side: number) {
    const left = edges[a], right = edges[b]
    if (!left || !right) return
    const key = [cells[a].tileId, cells[b].tileId, side].join('/')
    let costs = cache.get(key)
    if (!costs) {
      costs = Array.from({ length: 16 }, (_, pair) =>
        joint(left[(side + 4 - Math.floor(pair / 4)) % 4], right[(side + 6 - pair % 4) % 4]))
      cache.set(key, costs)
    }
    touching[a].push(seams.length)
    touching[b].push(seams.length)
    seams.push({ a, b, costs })
  }
  cells.forEach(({ tileId }, i) => {
    if (!tileId || !edges[i]) return
    if (!byTile.has(tileId)) byTile.set(tileId, [])
    byTile.get(tileId)!.push(i)
    if ((i + 1) % columns) connect(i, i + 1, 1)
    connect(i, i + columns, 2)
  })
  const all = seams.map((_, i) => i)
  function score(ids: number[]) {
    let cost = 0
    for (const i of ids) {
      const { a, b, costs } = seams[i]
      cost += costs[turns[a] * 4 + turns[b]]
    }
    return cost
  }
  const before = score(all)
  const original = turns.slice()
  // Jointly test repeated drawings, then refine individual 2×2 blocks
  // and loose pieces. Every trial includes seams outside the block.
  function improve(indices: number[], motifs: boolean) {
    const ids = [...new Set(indices.flatMap(i => touching[i]))]
    const start = indices.map(i => turns[i])
    let best = start
    const penalty = () => indices.reduce((sum, i) => sum + (turns[i] === original[i] ? 0 : 4), 0)
    let lowest = score(ids) + penalty()
    for (let mode = 0; mode < (motifs ? 6 : 1); mode++) {
      for (let offset = 0; offset < 4; offset++) {
        indices.forEach((i, k) => {
          const x = i % columns % 2, y = Math.floor(i / columns) % 2
          const spin = y ? 3 - x : x
          turns[i] = ([start[k], spin, 4 - spin, x, y, x + y][mode] + offset) % 4
        })
        const cost = score(ids) + penalty()
        if (cost < lowest) {
          lowest = cost
          best = indices.map(i => turns[i])
        }
      }
    }
    indices.forEach((i, k) => { turns[i] = best[k] })
  }
  for (const group of byTile.values()) improve(group, group.length >= 2)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i + columns + 1 < cells.length; i++) {
      if ((i + 1) % columns === 0) continue
      const block = [i, i + 1, i + columns, i + columns + 1]
      if (block.every(j => edges[j] && cells[j].tileId === cells[i].tileId)) improve(block, true)
    }
    for (const group of byTile.values()) for (const i of group) improve([i], false)
  }
  return {
    cells: cells.map((cell, i) => turns[i] === original[i] ? cell : { ...cell, rotation: turns[i] * 90 }),
    before, after: score(all),
  }
}
