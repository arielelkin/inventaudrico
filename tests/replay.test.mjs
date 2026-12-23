import test from 'node:test'
import assert from 'node:assert/strict'
import { decodeComposition, encodeComposition } from '../src/replay.ts'
import { patterns } from '../src/composition.ts'

const arcade = '/arcade/5'
const example = decodeComposition(arcade)

test('Arcade 5 matches the reference photograph, independent of browser image analysis', () => {
  const tiles = example.cells.map(c => Number(c.tileId.slice(-3)))
  assert.deepEqual(tiles, [
    5, 5, 39, 39, 5, 5,
    5, 5, 5, 5, 5, 5,
    18, 18, 5, 5, 18, 18,
    18, 18, 18, 18, 18, 18,
    18, 18, 18, 18, 18, 18,
    39, 39, 39, 39, 39, 39,
  ])
  assert.equal(example.cells.map(c => c.rotation / 90).join(''), '230123102310311031313131313131010101')
  assert.equal(encodeComposition(example), arcade)
  assert.deepEqual(decodeComposition('/arcade/5?v=1'), example)
})

test('all styles support independent variation, size, colour and diversity', () => {
  for (const style of patterns) {
    for (const suffix of ['', '/1x1', '/8x6?colour=red.blue.70', '/24x24?designs=40']) {
      const path = '/' + style + '/5' + suffix
      const state = decodeComposition(path)
      assert.equal(state.variation, 5)
      assert.equal(encodeComposition(state), path)
    }
  }
})

test('sparse edits disappear when reverted and a cleared grid has a short link', () => {
  const state = decodeComposition(arcade)
  state.cells[0].rotation += 90
  const path = encodeComposition(state)
  assert.equal(path, '/arcade/5#e000n')
  assert.deepEqual(decodeComposition(path), state)
  state.cells[0].rotation += 270
  assert.equal(encodeComposition(state), arcade)
  assert.equal(encodeComposition(decodeComposition('/arcade/5#empty')), '/arcade/5#empty')
})

test('links preserve gaps, manual turns, colour settings and edge undo', () => {
  const state = { ...example, rows: 1, columns: 2, mode: 'colour', dominant: 'blue', secondary: 'red',
    designs: 1, dominance: 35, cells: [{ tileId: 'tile-005', rotation: 90 }, {tileId: null, rotation: 0}],
    match: {rotations: [180, 0], count: 1, percent: 5} }
  const code = encodeComposition(state)
  assert.deepEqual(decodeComposition(code), state)
  state.cells[0].rotation += 360
  assert.equal(encodeComposition(state), code)
})

test('large boards with edge history fit within 2000 characters', () => {
  const state = { ...example, rows: 24, columns: 24, mode: 'diversity', cells: Array.from({length:576}, (_,i) =>
    example.cells[i] ?? {tileId:null,rotation:0}), match:{rotations:Array(576).fill(0),count:1,percent:10} }
  const code = encodeComposition(state)
  assert.ok(code.length < 2000)
  assert.equal(encodeComposition(decodeComposition(code)),code)
})

test('reject invalid settings, unknown tiles, overdrawn stock and partial grids', () => {
  for (const code of ['/bogus/1', '/arcade/5?v=2', '/arcade/5/25x1', '/arcade/-1', '/arcade/studio',
    '/arcade/5?colour=red.red.60', '/arcade/5?diversity=23', '/arcade/5?colour=blue.red.50&diversity=50',
    '/arcade/5#e00zz', '/arcade/5#e000401040204', '/arcade/5#g0001', '/arcade/5#e9904', '/arcade/5#e000n.5.0']) {
    assert.equal(decodeComposition(code), null, code)
  }
})

test('pending controls preserve the underlying recipe without storing the whole grid', () => {
  for (const [path, original] of [
    ['/arcade/5?colour=red.blue.70&base=auto', '/arcade/5'],
    ['/arcade/5?designs=14&baseColour=red.blue.70', '/arcade/5?colour=red.blue.70'],
    ['/arcade/5?baseDesigns=14', '/arcade/5?diversity=40'],
  ]) {
    const state = decodeComposition(path)
    assert.deepEqual(state.cells, decodeComposition(original).cells)
    assert.equal(encodeComposition(state), path)
  }
})

test('grout width is independent of generation and preserved with edits', () => {
  const edited = decodeComposition('/arcade/5#e000n')
  for (const grout of [0, 0.5, 1, 1.5, 2]) {
    const path = '/arcade/5' + (grout === 1 ? '' : '?grout=' + grout) + '#e000n'
    assert.equal(encodeComposition({ ...edited, grout }), path)
    assert.deepEqual(decodeComposition(path), { ...edited, grout })
  }
  for (const invalid of ['', '-0.5', '0.25', '1.6', '2.5', 'NaN']) {
    assert.equal(decodeComposition('/arcade/5?grout=' + invalid), null)
  }
})

test('design count is independent of board area, bounded by cells and stock', () => {
  for (const size of ['2x2', '6x6', '8x6']) {
    const path = '/arcade/5/' + size + '?designs=3'
    const state = decodeComposition(path)
    assert.equal(state.designs, 3)
    assert.equal(new Set(state.cells.map(c => c.tileId)).size, 3)
    assert.deepEqual(decodeComposition(encodeComposition(state)), state)
  }
  assert.equal(decodeComposition('/arcade/5/2x2?designs=5'), null)
  assert.equal(decodeComposition('/arcade/5/24x24?designs=83'), null)
  assert.equal(decodeComposition('/arcade/5?designs=0'), null)
  assert.equal(decodeComposition('/arcade/5?designs=8&colour=red.blue.60'), null)
  assert.deepEqual(decodeComposition('/arcade/5?diversity=40'), decodeComposition('/arcade/5?designs=14'))
})

test('unchecked controls leave no palette or design target in the link', () => {
  const inactive = { ...example, designs: 17, dominant: 'red', secondary: 'blue', dominance: 70 }
  assert.equal(encodeComposition(inactive), arcade)
  for (const option of ['colour=red.blue.70', 'designs=17']) {
    const path = arcade + '?' + option
    const active = decodeComposition(path)
    assert.equal(encodeComposition({ ...inactive, mode: active.mode, cells: active.cells }), path)
    const applied = active.mode === 'colour'
      ? {mode:'colour', dominant:'red', secondary:'blue', dominance:70}
      : {mode:'diversity', designs:17}
    const link = encodeComposition({ ...inactive, cells: active.cells, applied })
    const restored = decodeComposition(link)
    assert.equal(restored.mode, 'auto')
    assert.deepEqual(restored.cells, active.cells)
    assert.equal(encodeComposition({ ...inactive, applied, cells: decodeComposition(arcade + '#empty').cells }), arcade + '#empty')
  }
})
