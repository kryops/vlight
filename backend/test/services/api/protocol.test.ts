import { describe, expect, it } from 'vite-plus/test'

import {
  Dictionary,
  FixtureState,
  LiveChase,
  LiveMemory,
  LiveMovement,
  MasterData,
  MemoryState,
} from '@vlight/types'

import {
  getApiFixtureStateMessage,
  getApiMasterDataMessage,
  getApiStateMessage,
  getApiUniverseDeltaMessage,
  getApiUniverseMessage,
} from '../../../src/services/api/protocol'
import { universeSize } from '../../../src/services/config'

function getMasterDataMock(): MasterData {
  return {
    dynamicPages: [],
    fixtureGroups: [],
    fixtureTypes: [],
    fixtures: [],
    memories: [],
    chaseColorPresets: [],
    memorySceneStatePresets: [],
    liveMovementShapePresets: [],
    positionPresets: [],
    buttons: [],
    sequences: [],
    actions: [],
    inputDevices: [],
  }
}

describe('api/protocol', () => {
  it('getApiStateMessage', () => {
    const universe = Buffer.alloc(universeSize)
    const channels = Buffer.alloc(universeSize)
    const fixtures: Dictionary<FixtureState> = {
      '2': { on: true, channels: { r: 100 } },
    }
    const fixtureGroups: Dictionary<FixtureState> = {
      '2': { on: true, channels: { r: 100 } },
    }
    const memories: Dictionary<MemoryState> = {
      '2': { on: true, value: 100 },
    }
    const liveMemories: Dictionary<LiveMemory> = {
      '2': { on: true, value: 100, members: [], states: [] },
    }
    const liveChases: Dictionary<LiveChase> = {
      '2': {
        on: true,
        stopped: false,
        value: 100,
        members: [],
        colors: [],
        speed: 0,
        light: 1,
      },
    }
    const liveMovements: Dictionary<LiveMovement> = {
      '2': {
        on: true,
        stopped: false,
        members: [],
        pattern: 'circle',
        center: { pan: 127, tilt: 127 },
        scaleX: 100,
        scaleY: 100,
        rotation: 0,
        offset: 0,
        speed: 5,
      },
    }
    expect(
      getApiStateMessage({
        masterData: getMasterDataMock(),
        rawMasterData: getMasterDataMock(),
        projectSettings: { map: { width: 100, height: 60 } },
        universe,
        channels,
        fixtures,
        fixtureGroups,
        memories,
        liveMemories,
        liveChases,
        liveMovements,
        dmxMaster: 255,
        dmxMasterFade: 1,
        paused: false,
        globalSpeed: 0.5,
        buttons: {},
        matchingButtons: { a: true },
        sequences: {},
        inputDevices: { '1': { connected: true } },
      })
    ).toEqual({
      type: 'state',
      masterData: getMasterDataMock(),
      rawMasterData: getMasterDataMock(),
      projectSettings: { map: { width: 100, height: 60 } },
      universe: Array.from(universe),
      channels: Array.from(channels),
      fixtures,
      fixtureGroups,
      memories,
      liveMemories,
      liveChases,
      liveMovements,
      dmxMaster: 255,
      dmxMasterFade: 1,
      paused: false,
      globalSpeed: 0.5,
      buttons: {},
      matchingButtons: { a: true },
      sequences: {},
      inputDevices: { '1': { connected: true } },
    })
  })

  it('getApiMasterDataMessage', () => {
    expect(
      getApiMasterDataMessage({
        masterData: getMasterDataMock(),
        rawMasterData: getMasterDataMock(),
      })
    ).toEqual({
      type: 'masterdata',
      masterData: getMasterDataMock(),
      rawMasterData: getMasterDataMock(),
    })
  })

  it('getApiUniverseMessage', () => {
    const universe = Buffer.alloc(universeSize)
    expect(getApiUniverseMessage(universe)).toEqual({
      type: 'universe',
      universe: Array.from(universe),
    })
  })

  it('getApiUniverseDeltaMessage', () => {
    const universe = Buffer.from([0, 1, 2, 3, 4])
    expect(getApiUniverseDeltaMessage(universe, [1, 3, 4])).toEqual({
      type: 'universe-delta',
      channels: {
        1: 0,
        3: 2,
        4: 3,
      },
    })
  })

  it('getApiFixtureStateMessage', () => {
    const state: FixtureState = {
      on: true,
      channels: {
        r: 100,
      },
    }
    expect(getApiFixtureStateMessage('1', state)).toEqual({
      type: 'fixture',
      id: '1',
      state,
    })
  })
})
