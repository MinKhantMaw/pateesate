import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ringBeads, stringBeads } from '../src/utils/mala.ts'
import { malaGeometry } from '../src/utils/malaGeometry.ts'

test('ring shows all counted beads and the current bead, including spacers', () => {
  const beads = ringBeads(54, 108)
  assert.equal(beads.filter(bead => bead.lit).length, 54)
  assert.equal(beads.find(bead => bead.current)?.position, 54)
  assert.deepEqual(beads.filter(bead => bead.spacer).map(bead => bead.position), [27, 54, 81])
  assert.equal(ringBeads(0, 108).some(bead => bead.lit || bead.current), false)
  for (const target of [9, 27, 54]) {
    assert.equal(ringBeads(target - 1, target).filter(bead => bead.lit).length, target - 1)
  }
  assert.equal(ringBeads(100, 200).filter(bead => bead.lit).length, 54)
})

test('string slides one bead across round boundaries and keeps its left and right states', () => {
  const before = stringBeads(107, 108, 0)
  assert.equal(before[5].position, 107)
  assert.equal(before[5].current, true)
  assert.equal(before[6].guru, true)
  const after = stringBeads(0, 108, 1)
  assert.equal(after[5].guru, true)
  assert.equal(after[4].key, before[5].key)
  assert.equal(after.filter(bead => bead.lit).length, 5)
  assert.equal(after.slice(6).some(bead => bead.lit), false)
  assert.equal(stringBeads(27, 108, 0)[5].spacer, true)
  assert.equal(stringBeads(1, 9, 1).filter(bead => bead.current).length, 1)
})

test('string geometry forms the specified symmetric frown', () => {
  const center = malaGeometry(0)
  const left = malaGeometry(-5)
  const right = malaGeometry(5)
  assert.deepEqual(center, { x: 0, y: 0, diameter: 58, opacity: 1, rotation: 0, scale: 1.12 })
  assert.equal(left.x, -right.x)
  assert.equal(left.y, right.y)
  assert.ok(right.y > center.y)
  assert.equal(right.diameter, 30.5)
  assert.equal(right.opacity, 0.4)
  assert.ok(Math.abs(right.rotation - 0.8 * 180 / Math.PI) < 1e-10)
})
