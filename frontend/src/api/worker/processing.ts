import {
  ApiOutMessage,
  ApiStateMessage,
  InputDeviceStatus,
  LiveChase,
  LiveMemory,
  LiveMovement,
  MasterData,
  ProjectSettings,
  SequenceState,
} from '@vlight/types'
import { logger, assertNever, forEach, mergeObjects } from '@vlight/utils'
import { mergeFixtureStates, mergeMemoryStates } from '@vlight/controls'

import { getUniverseIndex } from '../util'

/** Current version of the state. Increased each time the backend emits a state update. */
let stateVersion = 0

export type ApiState = {
  [key in keyof Omit<ApiStateMessage, 'type'>]: ApiStateMessage[key] extends
    | any[]
    | MasterData
    ? ApiStateMessage[key] | undefined
    : ApiStateMessage[key]
} & {
  version?: number
}

/** Applies changed channels to a universe, returning a changed copy. */
function processChannelDeltaMap(
  universe: number[] | undefined,
  message: { [channel: number]: number }
) {
  const newUniverse = [...(universe ?? [])]
  for (const [channel, value] of Object.entries(message)) {
    newUniverse[getUniverseIndex(+channel)] = value
  }
  return newUniverse
}

function processApiMessage(message: ApiOutMessage, state: Partial<ApiState>) {
  switch (message.type) {
    case 'state': {
      const { type: _type, ...rest } = message

      // type checking
      const partialState: ApiState = rest

      Object.assign(state, partialState)
      state.version = ++stateVersion

      break
    }
    case 'masterdata':
      state.masterData = message.masterData
      state.rawMasterData = message.rawMasterData
      break

    case 'project-settings':
      // the backend always broadcasts the complete settings
      state.projectSettings = message.settings as ProjectSettings
      break

    case 'universe':
      state.universe = message.universe
      break

    case 'universe-delta':
      state.universe = processChannelDeltaMap(state.universe, message.channels)
      break

    case 'channels':
      state.channels = processChannelDeltaMap(state.channels, message.channels)
      break

    case 'fixture':
      state.fixtures = {
        ...state.fixtures,
      }

      forEach(
        message.id,
        id =>
          (state.fixtures![id] = mergeFixtureStates(
            message.merge ? state.fixtures![id] : undefined,
            message.state
          ))
      )
      break

    case 'fixture-group':
      state.fixtureGroups = {
        ...state.fixtureGroups,
      }

      forEach(
        message.id,
        id =>
          (state.fixtureGroups![id] = mergeFixtureStates(
            message.merge ? state.fixtureGroups![id] : undefined,
            message.state
          ))
      )
      break

    case 'memory':
      state.memories = {
        ...state.memories,
      }
      // The backend always merges memory states (e.g. to keep the computed `forceMaster`),
      // so we do the same regardless of `message.merge` to stay in sync
      forEach(
        message.id,
        id =>
          (state.memories![id] = mergeMemoryStates(
            state.memories![id],
            message.state
          ))
      )
      break

    // `null` (= deleted) is kept here and passed on, so the main thread
    // can remove the entry when applying the partial update
    case 'live-memory':
      state.liveMemories = {
        ...state.liveMemories,
        [message.id]:
          message.merge && message.state !== null
            ? mergeObjects(state.liveMemories?.[message.id], message.state)
            : (message.state as LiveMemory),
      }
      break

    case 'live-chase':
      state.liveChases = {
        ...state.liveChases,
        [message.id]:
          message.merge && message.state !== null
            ? mergeObjects(state.liveChases?.[message.id], message.state)
            : (message.state as LiveChase),
      }
      break

    case 'live-movement':
      state.liveMovements = {
        ...state.liveMovements,
        [message.id]:
          message.merge && message.state !== null
            ? mergeObjects(state.liveMovements?.[message.id], message.state)
            : (message.state as LiveMovement),
      }
      break

    case 'dmx-master':
      if (message.value !== undefined) state.dmxMaster = message.value
      if (message.fade !== undefined) state.dmxMasterFade = message.fade
      break

    case 'pause':
      state.paused = message.paused
      break

    case 'global-speed':
      state.globalSpeed = message.speed
      break

    case 'button-state':
      // inactive buttons are kept as `false` so the partial update to the main thread contains them
      state.buttons = { ...state.buttons, [message.id]: message.active }
      break

    case 'button-matching':
      // kept as `false` so the partial update to the main thread contains them
      state.matchingButtons = {
        ...state.matchingButtons,
        [message.id]: message.matching,
      }
      break

    // `null` (= stopped) is kept here and passed on, so the main thread
    // can remove the entry when applying the partial update
    case 'sequence-state':
      state.sequences = {
        ...state.sequences,
        [message.id]: message.state as SequenceState,
      }
      break

    // `null` (= removed) is kept here and passed on, so the main thread
    // can remove the entry when applying the partial update
    case 'input-device-state':
      state.inputDevices = {
        ...state.inputDevices,
        [message.id]: message.state as InputDeviceStatus,
      }
      break

    case 'heartbeat':
      break // handled outside

    default:
      assertNever(message)
      logger.error('Invalid API message received:', message)
  }
}

export function processApiMessages(
  messages: ApiOutMessage[],
  apiState: ApiState | undefined
): ApiState {
  logger.debug(`Processing ${messages.length} API messages`)

  const newState = { ...apiState }

  for (const message of messages) {
    processApiMessage(message, newState)
  }

  return newState as ApiState
}
