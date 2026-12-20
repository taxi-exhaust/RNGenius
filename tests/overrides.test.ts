import test from 'node:test'
import assert from 'node:assert/strict'
import { parsePrice, withPrice } from '../src/market/overrides'

test('Inline quotes accept compact SkyBlock prices and distinguish clear, zero and invalid text', () => {
  for (const [text, expected] of [
    ['  ', undefined],
    ['0', 0],
    ['0.50', 0.5],
    ['1.5k', 1500],
    ['3,000,000.25', 3000000.25],
    ['1 000', 1000],
    ['２０．１Ｍ', 20100000],
    ['2.35 B', 2350000000],
    ['1000b', 1e12],
    ['1T', 1e12],
    ['1.2t', null],
    ['.2k', 200],
    ['abc', null],
    ['-50', null],
    ['5e4', null],
    ['0.001', null],
    ['1001b', null],
    ['1.25.0', null],
    ['0,5', null],
    ['000,', null],
  ] as const)
    assert.equal(parsePrice(text), expected, text)
})
test('Resetting one side of an item preserves other custom prices', () => {
  const first = { key: { sell: 12 }, other: { sell: 25 } }
  const next = withPrice(first, 'key', 'buy', 0)
  assert.deepEqual(next.key, { buy: 0, sell: 12 })
  assert.deepEqual(withPrice(next, 'key', 'buy'), first)
  assert.deepEqual(withPrice(first, 'key', 'sell'), { other: { sell: 25 } })
  assert.deepEqual(first, { key: { sell: 12 }, other: { sell: 25 } })
})
