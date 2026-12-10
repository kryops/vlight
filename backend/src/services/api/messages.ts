import { ApiStateMessage } from '@vlight/types'
import { mapToDictionary } from '@vlight/utils'

import { getDmxMaster, getDmxUniverse, getDmxMasterFade } from '../universe'
import { channelUniverse } from '../../controls/channels'
import { fixtureStates } from '../../controls/fixtures'
import { fixtureGroupStates } from '../../controls/fixture-groups'
import { memoryStates, liveMemories } from '../../controls/memories'
import { liveChases } from '../../controls/chases/live-chases'
import { liveMovements } from '../../controls/movements/live-movements'
import { getGlobalSpeed, isPaused } from '../../controls/global'
import {
  buttonMatchingStates,
  buttonStates,
} from '../../controls/buttons/state'
import { sequenceStates } from '../../controls/sequences/state'
import { inputDeviceStatuses } from '../../inputs/state'
import { masterData, rawMasterData } from '../masterdata'
import { getProjectSettings } from '../project-settings'

import { getApiStateMessage } from './protocol'

/**
 * Returns an API message containing the complete application state including the master data.
 */
export function getFullState(): ApiStateMessage {
  return getApiStateMessage({
    masterData,
    rawMasterData,
    projectSettings: getProjectSettings(),
    universe: getDmxUniverse(),
    channels: channelUniverse,
    fixtures: mapToDictionary(fixtureStates),
    fixtureGroups: mapToDictionary(fixtureGroupStates),
    memories: mapToDictionary(memoryStates),
    liveMemories: mapToDictionary(liveMemories),
    liveChases: mapToDictionary(liveChases),
    liveMovements: mapToDictionary(liveMovements),
    dmxMaster: getDmxMaster(),
    dmxMasterFade: getDmxMasterFade(),
    paused: isPaused(),
    globalSpeed: getGlobalSpeed(),
    buttons: mapToDictionary(buttonStates),
    matchingButtons: mapToDictionary(buttonMatchingStates),
    sequences: mapToDictionary(sequenceStates),
    inputDevices: mapToDictionary(inputDeviceStatuses),
  })
}
