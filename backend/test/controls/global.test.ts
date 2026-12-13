import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { ApiGlobalSpeedMessage } from '@vlight/types'

import {
  getGlobalBeatAnchor,
  getGlobalSpeed,
  init,
} from '../../src/controls/global'

const mocks = vi.hoisted(() => ({
  handlers: new Map<string, (message: any) => boolean>(),
}))

vi.mock('../../src/services/state', () => ({
  getPersistedState: () => ({ paused: false, globalSpeed: 0.5 }),
}))
vi.mock('../../src/services/api/registry', () => ({
  registerApiMessageHandler: (
    type: string,
    handler: (message: any) => boolean
  ) => mocks.handlers.set(type, handler),
}))
vi.mock('../../src/controls/registry', () => ({
  controlRegistry: { register: vi.fn<() => void>() },
}))

function setSpeed(speed: number, tapped?: boolean) {
  const message: ApiGlobalSpeedMessage = {
    type: 'global-speed',
    speed,
    tapped,
  }
  return mocks.handlers.get('global-speed')!(message)
}

describe('global beat', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(10_000)
    init()
    setSpeed(0.5, true)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('aligns the beat to the time of a tap', () => {
    vi.setSystemTime(10_200)
    expect(setSpeed(0.5, true)).toBe(false)
    expect(getGlobalBeatAnchor()).toBe(10_200)
  })

  it('keeps the phase of the beat when the speed changes', () => {
    // a quarter into the beat
    vi.setSystemTime(10_625)
    expect(setSpeed(1)).toBe(true)
    expect(getGlobalSpeed()).toBe(1)
    expect(getGlobalBeatAnchor()).toBe(10_375)
  })
})
