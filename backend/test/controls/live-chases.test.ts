import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { ApiLiveChaseMessage, LiveChase } from '@vlight/types'

import {
  getLiveChaseLastStep,
  initLiveChases,
} from '../../src/controls/chases/live-chases'

const mocks = vi.hoisted(() => ({
  globalSpeed: 0.5,
  globalBeatAnchor: 0,
  liveChaseHandler: undefined as
    | undefined
    | ((message: ApiLiveChaseMessage) => boolean),
  globalSpeedHandler: undefined as undefined | (() => void),
  globalBeatHandler: undefined as undefined | (() => void),
  filledUniverses: new WeakSet<object>(),
}))

vi.mock('@vlight/controls', async importOriginal => ({
  ...(await importOriginal<typeof import('@vlight/controls')>()),
  getLiveChaseFixtureStates: () => ({ fixtureStates: {}, progress: undefined }),
}))
vi.mock('../../src/services/api', () => ({
  handleApiMessage: vi.fn<() => void>(),
}))
vi.mock('../../src/services/api/registry', () => ({
  registerApiMessageHandler: (_: string, handler: any) =>
    (mocks.liveChaseHandler = handler),
}))
vi.mock('../../src/services/masterdata', () => ({
  masterData: {},
  masterDataMaps: {},
}))
vi.mock('../../src/services/state', () => ({
  getPersistedState: () => ({ liveChases: {} }),
}))
vi.mock('../../src/services/universe', () => ({
  createUniverse: () => ({}),
  isUniverseActive: () => false,
  isUniverseEmpty: (universe: object) => !mocks.filledUniverses.has(universe),
  overwriteUniverse: (universe: object) => mocks.filledUniverses.add(universe),
  removeUniverse: vi.fn<() => void>(),
  setUniverseOutput: () => false,
  setUniverseChannels: vi.fn<() => void>(),
  setUniverseChannelsFrom: vi.fn<() => void>(),
  setUniverseOverride: vi.fn<() => void>(),
  stopUniverseChannelFades: vi.fn<() => void>(),
}))
vi.mock('../../src/controls/registry', () => ({
  controlRegistry: { register: vi.fn<() => void>() },
}))
vi.mock('../../src/controls/global', () => ({
  getGlobalSpeed: () => mocks.globalSpeed,
  getGlobalBeatAnchor: () => mocks.globalBeatAnchor,
  isPaused: () => false,
  registerPauseHandler: vi.fn<() => void>(),
  registerGlobalSpeedHandler: (handler: () => void) =>
    (mocks.globalSpeedHandler = handler),
  registerGlobalBeatHandler: (handler: () => void) =>
    (mocks.globalBeatHandler = handler),
}))

const chase: LiveChase = {
  on: true,
  stopped: false,
  members: [],
  value: 255,
  speed: 1,
  light: 1,
  colors: [],
}

let nextId = 1
let id = ''

function send(state: Partial<LiveChase>, extra?: Partial<ApiLiveChaseMessage>) {
  mocks.liveChaseHandler!({ type: 'live-chase', id, state, ...extra })
}

/** Advances the time, with the timers firing `lateness` ms late. */
function advance(ms: number, lateness = 0) {
  vi.setSystemTime(Date.now() + lateness)
  vi.advanceTimersByTime(ms)
}

function lastStepTime() {
  return getLiveChaseLastStep(id)?.time
}

describe('live chase steps', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(10_000)
    mocks.globalSpeed = 0.5
    mocks.globalBeatAnchor = 0
    initLiveChases()
    id = `chase-${nextId++}`
  })

  afterEach(() => {
    send(null as any)
    vi.useRealTimers()
  })

  it('do not drift when the timers are late', () => {
    send(chase)
    for (let i = 1; i <= 5; i++) {
      advance(1000, 30)
      expect(lastStepTime()).toBeCloseTo(10_000 + i * 1000, 0)
    }
  })

  it('are aligned to a tap', () => {
    send(chase)
    advance(1000)
    expect(lastStepTime()).toBeCloseTo(11_000, 0)

    // early in the step: delays the next step
    advance(200)
    send({ speed: 1 }, { merge: true, tapped: true })
    advance(900)
    expect(lastStepTime()).toBeCloseTo(11_000, 0)
    advance(100)
    expect(lastStepTime()).toBeCloseTo(12_200, 0)

    // late in the step: steps immediately
    advance(700)
    send({ speed: 1 }, { merge: true, tapped: true })
    expect(lastStepTime()).toBeCloseTo(12_900, 0)
  })

  it('stay on the global beat grid when synced to the global speed', () => {
    mocks.globalBeatAnchor = 100
    send({ ...chase, globalSpeed: true, globalSpeedFactor: 2 })

    // snapped to the beat grid
    advance(1000)
    expect(lastStepTime()).toBeUndefined()
    advance(100)
    expect(lastStepTime()).toBeCloseTo(11_100, 0)

    // global speed change: next step on the new grid
    vi.setSystemTime(11_300)
    mocks.globalSpeed = 0.4
    mocks.globalBeatAnchor = 11_200
    mocks.globalSpeedHandler!()
    advance(500)
    expect(lastStepTime()).toBeCloseTo(11_100, 0)
    advance(200)
    expect(lastStepTime()).toBeCloseTo(12_000, 0)

    // tapped beat: shifted by less than half a beat
    vi.setSystemTime(12_100)
    mocks.globalBeatAnchor = 12_100
    mocks.globalBeatHandler!()
    advance(800)
    expect(lastStepTime()).toBeCloseTo(12_900, 0)
  })
})
