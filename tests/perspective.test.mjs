import test from 'node:test'
import assert from 'node:assert/strict'
import { projectBoard, readView, viewPath } from '../src/perspective.ts'
import { decodeComposition } from '../src/replay.ts'

test('view parameters preserve both the recipe and the edited cells', () => {
  const path = '/arcade/5?grout=2#e000n'
  const shared = viewPath(path, 'interactive', 57, -42)
  assert.deepEqual(readView(new URL(shared, 'https://example.org').search),
    {view: 'interactive', tilt: 57, rotation: -42})
  assert.deepEqual(decodeComposition(shared), decodeComposition(path))
  assert.equal(viewPath(path, 'flat', 57, -42), path)
  assert.deepEqual(readView('?view=unknown&tilt=90&rotation=Infinity'), readView(''))
})

test('isometric axes give a square board a √3 aspect, independent of scale', () => {
  for (const size of [200, 1205, 4846]) {
    const { aspect, style } = projectBoard(size, size, 'isometric', 0, 0)
    assert.ok(Math.abs(aspect - Math.sqrt(3)) < 1e-10)
    assert.ok(!style.transform.includes('perspective'))
  }
})

test('interactive rotation stays bounded at steep angles on narrow boards', () => {
  for (const rotation of [-180,-45,0,45,90,180]) {
    const {aspect, style} = projectBoard(200, 4846, 'interactive', 75, rotation)
    assert.ok(Number.isFinite(aspect) && aspect > 0)
    assert.doesNotMatch(JSON.stringify(style), /NaN|Infinity/)
  }
})

test('interactive view keeps its pivot, scale and viewport while rotating', () => {
  for (const [w, h] of [[1205, 1205], [200, 4846], [4846, 200]]) {
    const {style: initial} = projectBoard(w, h, 'interactive', 0, 0)
    for (const tilt of [0, 23.45, 50, 75]) {
      for (let rotation = -180; rotation < 180; rotation += 5) {
        const {aspect, style} = projectBoard(w, h, 'interactive', tilt, rotation)
        assert.equal(aspect, 1)
        for (const key of ['left', 'top', 'width', 'height']) assert.equal(style[key], initial[key])
        const distance = parseFloat(style.transform.split('(')[1])
        const pitch = tilt * Math.PI / 180, yaw = rotation * Math.PI / 180
        for (const x of [-.5, .5].map(k => k * parseFloat(style.width))) {
          for (const y of [-.5, .5].map(k => k * parseFloat(style.height))) {
            const along = x * Math.sin(yaw) + y * Math.cos(yaw)
            const perspective = 1 / (1 - along * Math.sin(pitch) / distance)
            assert.ok(Math.abs((x * Math.cos(yaw) - y * Math.sin(yaw)) * perspective) <= 50)
            assert.ok(Math.abs(along * Math.cos(pitch) * perspective) <= 50)
          }
        }
      }
    }
  }
})

test('dragged angles survive copying a link with sub-degree precision', () => {
  const path = viewPath('/arcade/5', 'interactive', 44.12, -24.35)
  assert.deepEqual(readView(new URL(path, 'https://example.org').search),
    {view: 'interactive', tilt: 44.12, rotation: -24.35})
})
