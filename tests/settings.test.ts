import { describe, expect, it } from 'vitest'
import { resolveTheme } from '../src/ui/settings'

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
