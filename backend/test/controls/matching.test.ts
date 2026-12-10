import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import type { Action, FixtureAction, ProgrammableButton } from '@vlight/types'

import { masterDataMaps } from '../../src/services/masterdata'
import { buttonStates } from '../../src/controls/buttons/state'
import {
  actionMatches,
  actionsMatch,
  buttonMatches,
} from '../../src/controls/actions/matching'

const states = vi.hoisted(() => ({
  channels: new Map<string, number>(),
  fixtures: new Map<string, Record<string, any>>(),
  liveChases: new Map<string, Record<string, any>>(),
  sequences: new Map<string, Record<string, any>>(),
  global: { paused: false, speed: 1 },
}))

vi.mock('../../src/controls/actions/adapters', () => {
  const mapAdapter = (map: Map<string, any>) => ({
    name: 'test',
    getIds: () => [...map.keys()],
    get: (id: string) => map.get(id),
    set: () => {},
  })
  const empty = mapAdapter(new Map())
  return {
    channelsAdapter: {
      name: 'channels',
      getIds: () =>
        [...states.channels.entries()]
          .filter(([, value]) => value > 0)
          .map(([id]) => id),
      get: (id: string) => ({ value: states.channels.get(id) ?? 0 }),
      set: () => {},
    },
    dmxMasterAdapter: { ...empty, get: () => ({ value: 255, fade: 0 }) },
    dmxMasterId: 'dmx-master',
    pauseAdapter: { ...empty, get: () => ({ paused: states.global.paused }) },
    pauseId: 'pause',
    globalSpeedAdapter: {
      ...empty,
      get: () => ({ speed: states.global.speed }),
    },
    globalSpeedId: 'global-speed',
    fixturesAdapter: mapAdapter(states.fixtures),
    fixtureGroupsAdapter: empty,
    memoriesAdapter: empty,
    liveMemoriesAdapter: empty,
    liveChasesAdapter: mapAdapter(states.liveChases),
    liveMovementsAdapter: empty,
    sequencesAdapter: mapAdapter(states.sequences),
    buttonsAdapter: empty,
  }
})
vi.mock('../../src/services/api', () => ({
  handleApiMessage: vi.fn<(message: unknown) => void>(),
}))
vi.mock('../../src/services/masterdata', () => ({
  masterData: {},
  masterDataMaps: {
    buttons: new Map(),
    actions: new Map(),
    fixtures: new Map(),
  },
}))
vi.mock('@vlight/controls', async importOriginal => ({
  ...(await importOriginal<typeof import('@vlight/controls')>()),
  mapFixtureList: (members: string[]) => members,
}))

function addButton(button: Partial<ProgrammableButton> & { id: string }) {
  masterDataMaps.buttons.set(button.id, { down: [], up: [], ...button })
}

describe('controls/actions/matching', () => {
  beforeEach(() => {
    states.channels.clear()
    states.fixtures.clear()
    states.liveChases.clear()
    states.sequences.clear()
    states.global.paused = false
    states.global.speed = 1
    masterDataMaps.buttons.clear()
    masterDataMaps.actions.clear()
    buttonStates.clear()
  })

  it('compares only the values contained in the state', () => {
    states.fixtures.set('a', { on: true, channels: { r: 255, g: 10 } })
    const action: FixtureAction = {
      type: 'fixture',
      members: ['a'],
      state: { on: true, channels: { r: 255 } },
      partial: true,
    }
    expect(actionMatches(action)).toBe(true)
    // also in non-partial mode
    expect(actionMatches({ ...action, partial: false })).toBe(true)
    expect(actionMatches({ ...action, state: { channels: { g: 20 } } })).toBe(
      false
    )

    states.fixtures.set('a', { on: false, channels: { r: 255, g: 10 } })
    expect(actionMatches(action)).toBe(false)
  })

  it('requires all entities to match, ignoring missing ones', () => {
    states.channels.set('1', 100)
    states.channels.set('2', 50)
    expect(actionMatches({ type: 'channels', channels: { 1: 100 } })).toBe(true)
    expect(
      actionMatches({ type: 'channels', channels: { 1: 100, 2: 100 } })
    ).toBe(false)
    expect(
      actionMatches({
        type: 'fixture',
        members: ['missing'],
        state: { on: true },
      })
    ).toBeUndefined()
  })

  it('ignores the name of live entities in non-partial mode', () => {
    states.liveChases.set('a', { name: 'A', on: true, value: 255 })
    expect(
      actionMatches({
        type: 'live-chase',
        ids: ['a'],
        state: { name: 'B', on: true },
        step: true,
      })
    ).toBe(true)
    expect(
      actionMatches({ type: 'live-chase', ids: ['a'], state: {}, step: true })
    ).toBeUndefined()
  })

  it('checks global controls and speeds', () => {
    expect(actionMatches({ type: 'global', control: 'resume' })).toBe(true)
    expect(actionMatches({ type: 'global', control: 'pause' })).toBe(false)
    expect(
      actionMatches({ type: 'global', control: 'toggle-pause' })
    ).toBeUndefined()
    expect(actionMatches({ type: 'global', control: 'all-off' })).toBe(true)
    states.channels.set('1', 1)
    expect(actionMatches({ type: 'global', control: 'all-off' })).toBe(false)

    expect(actionMatches({ type: 'global-speed', speed: 1 })).toBe(true)
    expect(actionMatches({ type: 'global-speed', speed: 2 })).toBe(false)
  })

  it('checks the status of sequences', () => {
    states.sequences.set('a', { status: 'running' })
    const ids = ['a']
    expect(actionMatches({ type: 'sequence', ids, control: 'start' })).toBe(
      true
    )
    expect(actionMatches({ type: 'sequence', ids, control: 'stop' })).toBe(
      false
    )
    expect(
      actionMatches({ type: 'sequence', ids, control: 'toggle' })
    ).toBeUndefined()
  })

  it('ignores actions that cannot be checked', () => {
    states.channels.set('1', 100)
    const channelAction: Action = { type: 'channels', channels: { 1: 100 } }
    const relativeAction: Action = { type: 'global', control: 'double-speed' }
    expect(actionsMatch([channelAction, relativeAction])).toBe(true)
    expect(actionsMatch([relativeAction])).toBe(false)
    expect(actionsMatch([])).toBe(false)
  })

  it('checks buttons and named actions recursively', () => {
    states.channels.set('1', 100)
    addButton({
      id: 'a',
      down: [{ type: 'channels', channels: { 1: 100 } }],
    })
    addButton({ id: 'b', down: [{ type: 'button', ids: ['a'], down: true }] })
    addButton({ id: 'c', down: [{ type: 'button', ids: ['a'], down: false }] })
    expect(buttonMatches('a')).toBe(true)
    // matching counts as pressed
    expect(buttonMatches('b')).toBe(true)
    expect(buttonMatches('c')).toBe(true)

    buttonStates.set('a', true)
    expect(buttonMatches('c')).toBe(false)

    masterDataMaps.actions.set('named', {
      id: 'named',
      type: 'channels',
      channels: { 1: 50 },
    })
    expect(actionMatches({ type: 'action', ids: ['named'] })).toBe(false)
  })

  it('stops at buttons that press themselves', () => {
    addButton({ id: 'a', down: [{ type: 'button', ids: ['b'], down: true }] })
    addButton({ id: 'b', down: [{ type: 'button', ids: ['a'], down: true }] })
    expect(buttonMatches('a')).toBe(false)
  })
})
