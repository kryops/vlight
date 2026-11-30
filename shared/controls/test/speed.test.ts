import { describe, expect, it } from 'vite-plus/test'

import { LiveChase } from '@vlight/types'

import {
  ensureGlobalSpeedFactor,
  formatGlobalSpeedFactor,
  getClosestGlobalSpeedFactor,
  getLiveChaseFade,
  getLiveChaseSpeed,
  getSyncedSpeed,
} from '../src'

const chase: LiveChase = {
  on: true,
  stopped: false,
  members: [],
  value: 255,
  speed: 2,
  light: 1,
  colors: [],
}

describe('getSyncedSpeed', () => {
  it('returns the local speed when not synced', () => {
    expect(getSyncedSpeed(3, {}, 0.5)).toBe(3)
    expect(getSyncedSpeed(3, { globalSpeedFactor: 4 }, 0.5)).toBe(3)
  })

  it('multiplies the global speed with the factor', () => {
    expect(getSyncedSpeed(3, { globalSpeed: true }, 0.5)).toBe(0.5)
    expect(
      getSyncedSpeed(3, { globalSpeed: true, globalSpeedFactor: 8 }, 0.5)
    ).toBe(4)
  })
})

describe('global speed factor', () => {
  it('rounds to the closest power of 2', () => {
    expect(getClosestGlobalSpeedFactor(2, 0.5)).toBe(4)
    expect(getClosestGlobalSpeedFactor(1.3, 0.5)).toBe(2)
    expect(getClosestGlobalSpeedFactor(0.1, 0.5)).toBe(0.25)
  })

  it('clamps to the supported range', () => {
    expect(ensureGlobalSpeedFactor(1000)).toBe(128)
    expect(ensureGlobalSpeedFactor(0.001)).toBe(1 / 16)
  })

  it('formats factors', () => {
    expect(formatGlobalSpeedFactor(4)).toBe('×4')
    expect(formatGlobalSpeedFactor(1)).toBe('×1')
    expect(formatGlobalSpeedFactor(0.25)).toBe('×1/4')
  })
})

describe('live chase speed and fade', () => {
  it('uses the absolute fade when not locked', () => {
    expect(getLiveChaseFade({ ...chase, fade: 0.3 }, 0.5)).toBe(0.3)
  })

  it('applies the fade ratio to the effective speed', () => {
    const synced: LiveChase = {
      ...chase,
      globalSpeed: true,
      globalSpeedFactor: 2,
      fadeLockedToSpeed: true,
      fadeRatio: 0.5,
    }
    expect(getLiveChaseSpeed(synced, 0.5)).toBe(1)
    expect(getLiveChaseFade(synced, 0.5)).toBe(0.5)
    expect(getLiveChaseFade({ ...synced, globalSpeed: false }, 0.5)).toBe(1)
  })

  it('falls back to the ratio of the absolute fade and speed', () => {
    expect(
      getLiveChaseFade({ ...chase, fadeLockedToSpeed: true, fade: 1 }, 0.5)
    ).toBe(1)
    expect(
      getLiveChaseFade(
        { ...chase, fadeLockedToSpeed: true, fade: 1, globalSpeed: true },
        0.5
      )
    ).toBe(0.25)
  })
})
