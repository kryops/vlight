import { describe, expect, it } from 'vite-plus/test'

import { LiveChase } from '@vlight/types'

import {
  ensureGlobalSpeedFactor,
  formatGlobalSpeedFactor,
  getClosestGlobalSpeedFactor,
  getLiveChaseFade,
  getLiveChaseSpeed,
  getSpeedFlashDivider,
  getStepAlignmentShift,
  getSyncedSpeed,
  isBeatFlashActive,
  isStepFlashActive,
  registerTap,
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

describe('registerTap', () => {
  const tapAll = (times: number[]) => {
    let taps: number[] = []
    let speed: number | undefined
    for (const time of times) {
      ;({ taps, speed } = registerTap(taps, time))
    }
    return { taps, speed }
  }

  it('returns no speed for the first tap', () => {
    expect(registerTap([], 1000)).toEqual({ taps: [1000], speed: undefined })
  })

  it('averages the time between the last 3 taps', () => {
    expect(tapAll([0, 500]).speed).toBe(0.5)
    expect(tapAll([0, 500, 1100]).speed).toBe(0.55)
    expect(tapAll([0, 500, 1100, 1700])).toEqual({
      taps: [500, 1100, 1700],
      speed: 0.6,
    })
  })

  it('starts over after a long pause', () => {
    expect(tapAll([0, 500, 6000]).speed).toBeUndefined()
  })

  it('only keeps the last tap when going much faster', () => {
    expect(tapAll([0, 1000, 2000, 2200]).speed).toBeCloseTo(0.2)
  })

  it('starts over when going much slower', () => {
    expect(tapAll([0, 200, 400, 1400]).speed).toBeUndefined()
  })
})

describe('speed flash', () => {
  it('flashes every n-th beat/step for fast speeds', () => {
    expect(getSpeedFlashDivider(1)).toBe(1)
    expect(getSpeedFlashDivider(0.2)).toBe(1)
    expect(getSpeedFlashDivider(0.15)).toBe(2)
    expect(getSpeedFlashDivider(0.04)).toBe(8)
  })

  it('flashes shortly after a step', () => {
    expect(isStepFlashActive(3, 0, 1)).toBe(true)
    expect(isStepFlashActive(3, 0.05, 1)).toBe(true)
    expect(isStepFlashActive(3, 0.1, 1)).toBe(false)
    expect(isStepFlashActive(3, -0.01, 1)).toBe(false)
    // only every 2nd step
    expect(isStepFlashActive(3, 0, 0.15)).toBe(false)
    expect(isStepFlashActive(4, 0, 0.15)).toBe(true)
    expect(isStepFlashActive(0, 0, 0)).toBe(false)
  })

  it('flashes on each beat after the anchor', () => {
    expect(isBeatFlashActive(0, 0.5)).toBe(true)
    expect(isBeatFlashActive(0.2, 0.5)).toBe(false)
    expect(isBeatFlashActive(1.55, 0.5)).toBe(true)
    expect(isBeatFlashActive(1.65, 0.5)).toBe(false)
    // only every 2nd beat
    expect(isBeatFlashActive(0.15, 0.15)).toBe(false)
    expect(isBeatFlashActive(0.3, 0.15)).toBe(true)
  })
})

describe('getStepAlignmentShift', () => {
  it('delays the steps when the tap is early in the step', () => {
    expect(getStepAlignmentShift(0.25, 1)).toBeCloseTo(0.25)
  })

  it('brings the next step forward when the tap is late in the step', () => {
    expect(getStepAlignmentShift(0.75, 1)).toBeCloseTo(-0.25)
  })

  it('shifts by at most half a beat when stepping every n beats', () => {
    expect(getStepAlignmentShift(1.1, 2, 0.5)).toBeCloseTo(0.1)
    expect(getStepAlignmentShift(1.4, 2, 0.5)).toBeCloseTo(-0.1)
  })

  it('aligns to the step when stepping faster than the beat', () => {
    expect(getStepAlignmentShift(0.3, 0.25, 0.5)).toBeCloseTo(0.05)
    expect(getStepAlignmentShift(0.3, 0, 0.5)).toBe(0)
  })
})
