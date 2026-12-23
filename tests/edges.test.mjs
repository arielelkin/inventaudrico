import test from 'node:test'
import assert from 'node:assert/strict'
import { joint, matchEdges, readEdges } from '../src/edges.ts'

const solid = value => Array(96).fill(value)

test('clockwise profiles line up in reverse across a shared seam', () => {
  const pattern = [...solid(30).slice(0, 48), ...solid(180).slice(0, 48)]
  assert.equal(joint(pattern, pattern.toReversed()), 0)
  assert.ok(joint(pattern, pattern) > 0)
  const pixels = new Uint8ClampedArray(32 * 32 * 4)
  for (let i = 0; i < pixels.length; i += 4) pixels[i] = i / 4 % 32
  const sides = readEdges(pixels, 32)
  assert.equal(sides[0][0], sides[2][90])
  assert.equal(sides[1][0], 30)
})

test('matching improves the seam without changing inventory, positions or gaps', () => {
  const features = {
    a: { profiles: [30, 30, 30, 30].map(solid) },
    b: { profiles: [30, 180, 180, 180].map(solid) },
  }
  const cells = ['a', 'b', null, 'a', null, 'b'].map(tileId => ({ tileId, rotation: 0 }))
  const result = matchEdges(cells, 3, features)
  assert.ok(result.after < result.before)
  assert.equal(result.after, 0)
  assert.deepEqual(result.cells.map(c => c.tileId), cells.map(c => c.tileId))
  assert.equal(result.cells[1].rotation, 270)
  assert.ok(cells.every(c => c.rotation === 0))
})

test('row boundaries, gaps and missing photos create no phantom seams', () => {
  const cells = [null, 'a', 'b', 'missing'].map(tileId => ({ tileId, rotation: 0 }))
  const result = matchEdges(cells, 2, {
    a: { profiles: Array(4).fill(solid(40)) },
    b: { profiles: Array(4).fill(solid(90)) },
  })
  assert.equal(result.before, 0)
  assert.deepEqual(result.cells, cells)
})
