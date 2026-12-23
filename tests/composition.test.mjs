import test from 'node:test'
import assert from 'node:assert/strict'
import { inventory } from '../src/data/inventory.ts'
import { motifColors } from '../src/data/palette.ts'
import { createSmartArrangement, patterns } from '../src/composition.ts'

// A deterministic range of tones lets us exercise the planner without a canvas.
const features = Object.fromEntries(inventory.map((tile, i) => [tile.id, {
  hue: i * 19 % 360, lightness: .4 + (i % 20) / 40, saturation: .3, edge: .1,
}]))
const generate = (pattern, rows = 6, columns = 6, variation = 0, direction, diversity) =>
  createSmartArrangement(inventory, features, rows, columns, variation, direction, diversity, pattern)
const distinct = cells => new Set(cells.map(cell => cell.tileId)).size

test('automatic styles repeat complete motifs on a 6×6 floor', () => {
  const frame = generate('frames')
  assert.equal(distinct(frame), 4)
  assert.equal(distinct([0, 5, 30, 35].map(i => frame[i])), 1)
  assert.equal(distinct([1, 6, 11, 34].map(i => frame[i])), 1)
  assert.deepEqual([14, 15, 20, 21].map(i => frame[i].rotation), [0, 90, 270, 180])
  const patch = generate('patchwork')
  for (const i of [0, 2, 4, 12, 14, 16, 24, 26, 28]) {
    const block = [i, i + 1, i + 6, i + 7].map(j => patch[j])
    assert.equal(distinct(block), 1)
    assert.deepEqual(block.map(cell => cell.rotation), [0, 90, 270, 180])
  }
  assert.equal(distinct(generate('weave')), 2)
  assert.equal(distinct(generate('waves')), 3)
})

test('all styles respect inventory, dimensions, and explicit variety', () => {
  for (const style of patterns) {
    for (const [r, c] of [[1, 1], [1, 9], [5, 9], [6, 6], [8, 8], [24, 24]]) {
      for (const diversity of [undefined, 10, 25, 100]) {
        const cells = generate(style, r, c, 2, undefined, diversity)
        assert.equal(cells.length, r * c)
        assert.ok(cells.every(cell => cell.tileId && cell.rotation % 90 === 0))
        for (const tile of inventory) assert.ok(cells.filter(cell => cell.tileId === tile.id).length <= tile.good)
        if (diversity) assert.ok(distinct(cells) >= Math.min(82, Math.round(r * c * diversity / 100)))
      }
    }
  }
})

test('colour quotas survive reordering and use the secondary family for shortages', () => {
  const family = color => new Set(inventory.filter(t => motifColors.get(t.id) === color).map(t => t.id))
  const dominantTileIds = family('green'), secondaryTileIds = family('neutral')
  for (const style of patterns) {
    for (const dominance of [30, 60, 80]) {
      const cells = generate(style, 6, 6, 0, { dominantTileIds, secondaryTileIds, dominance })
      assert.equal(cells.filter(c => dominantTileIds.has(c.tileId)).length, Math.min(22, Math.round(36 * dominance / 100)))
      assert.ok(cells.every(c => dominantTileIds.has(c.tileId) || secondaryTileIds.has(c.tileId)))
    }
  }
})

test('windmill repeats its sails by quarter turns and portals leave the bottom open', () => {
  const panel = generate('windmill')
  for (let i = 0; i < 36; i++) {
    const quarter = i % 6 * 6 + 5 - Math.floor(i / 6)
    assert.equal(panel[i].tileId, panel[quarter].tileId)
    assert.equal((panel[i].rotation + 90) % 360, panel[quarter].rotation)
  }
  const arch = generate('portals')
  assert.equal(distinct(arch.slice(0, 6)), 1)
  assert.equal(distinct(arch.slice(-6)), 3)
})

test('the five new layouts preserve their defining shapes on the default board', () => {
  const panel = style => {
    const cells = generate(style)
    return (x, y) => cells[y * 6 + x].tileId
  }
  const eclipse = panel('eclipse')
  assert.equal(eclipse(0, 0), eclipse(5, 5))
  assert.notEqual(eclipse(0, 2), eclipse(5, 2))
  const tartan = panel('tartan')
  assert.equal(tartan(1, 1), tartan(4, 4))
  assert.equal(tartan(1, 0), tartan(0, 1))
  assert.notEqual(tartan(1, 1), tartan(1, 0))
  const ribbon = panel('meander')
  for (let y = 1; y <= 4; y++) assert.equal(ribbon(1, y), ribbon(3, y))
  const atelier = panel('atelier')
  assert.equal(new Set([atelier(0, 0), atelier(5, 0), atelier(0, 5), atelier(5, 5)]).size, 4)
  const dunes = panel('dunes')
  assert.equal(dunes(4, 0), dunes(5, 1))
  assert.notEqual(dunes(4, 0), dunes(0, 0))
})
