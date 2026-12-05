import { describe, expect, it } from 'vitest'
import { resolveTheme, shuffled } from '../src/ui/settings'

describe('theme setting', () => {
  it('is Christmas in December when automatic', () => {
    expect(resolveTheme('auto', new Date(2026, 11, 1))).toBe('christmas')
    expect(resolveTheme('auto', new Date(2026, 11, 31))).toBe('christmas')
    expect(resolveTheme('auto', new Date(2027, 0, 1))).toBe('standard')
    expect(resolveTheme('auto', new Date(2026, 10, 30))).toBe('standard')
  })

  it('respects an explicit choice all year', () => {
    expect(resolveTheme('standard', new Date(2026, 11, 24))).toBe('standard')
    expect(resolveTheme('christmas', new Date(2026, 6, 1))).toBe('christmas')
  })
})

describe('random seat order', () => {
  it('shuffles without losing or repeating anyone', () => {
    const seats = ['a', 'b', 'c', 'd', 'e', 'f']
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      const order = shuffled(seats)
      expect([...order].sort()).toEqual(seats)
      seen.add(order.join(''))
    }
    expect(seen.size).toBeGreaterThan(100)
    expect(seats).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })

  it('gives every seat a fair chance to play last', () => {
    const last = new Map<string, number>()
    for (let i = 0; i < 6000; i++) {
      const who = shuffled(['a', 'b', 'c']).at(-1)!
      last.set(who, (last.get(who) ?? 0) + 1)
    }
    for (const n of last.values()) expect(n).toBeGreaterThan(1800)
  })
})
