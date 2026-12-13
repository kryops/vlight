import {
  ApiChannelMessage,
  ApiFixtureStateMessage,
  ApiFixtureGroupStateMessage,
  ApiMemoryStateMessage,
  ApiRemoveEntityMessage,
  ApiUpdateEntityMessage,
  ApiAddEntityMessage,
  ApiEntityMessage,
  FixtureState,
  IdType,
  MemoryState,
  EntityName,
  EntityType,
  ApiResetStateMessage,
  ApiProjectSettingsMessage,
  ProjectSettings,
  LiveMemory,
  ApiLiveMemoryMessage,
  ApiLiveChaseMessage,
  LiveChase,
  ApiLiveMovementMessage,
  LiveMovement,
  ApiDmxMasterMessage,
  ApiPauseMessage,
  ApiGlobalSpeedMessage,
  ApiButtonMessage,
  ApiSequenceMessage,
  SequenceControl,
} from '@vlight/types'

export function getApiChannelMessage(
  channels: number[],
  value: number
): ApiChannelMessage {
  const message: ApiChannelMessage = {
    type: 'channels',
    channels: {},
  }
  channels.forEach(channel => (message.channels[channel] = value))
  return message
}

export function getApiFixtureStateMessage(
  id: IdType | IdType[],
  state: Partial<FixtureState>,
  merge: boolean
): ApiFixtureStateMessage {
  return {
    type: 'fixture',
    id,
    state,
    merge,
  }
}

export function getApiFixtureGroupStateMessage(
  id: IdType | IdType[],
  state: Partial<FixtureState>,
  merge: boolean
): ApiFixtureGroupStateMessage {
  return {
    type: 'fixture-group',
    id,
    state,
    merge,
  }
}

export function getApiMemoryStateMessage(
  id: IdType | IdType[],
  state: Partial<MemoryState>,
  merge: boolean,
  fade?: number
): ApiMemoryStateMessage {
  return {
    type: 'memory',
    id,
    state,
    merge,
    fade,
  }
}

export function getApiEditEntityMessage<T extends EntityName>(
  entity: T,
  entry: EntityType<T>,
  forceAdd?: boolean
): ApiAddEntityMessage<T> | ApiUpdateEntityMessage<T> {
  return {
    type: entry.id && !forceAdd ? 'update-entity' : 'add-entity',
    entity,
    entry,
  }
}

export function getApiRemoveEntityMessage<T extends EntityName>(
  entity: T,
  id: IdType
): ApiRemoveEntityMessage<T> {
  return {
    type: 'remove-entity',
    entity,
    id,
  }
}

export function getApiSetEntitiesMessage<T extends EntityName>(
  entity: T,
  entries: EntityType<T>[]
): ApiEntityMessage<T> {
  return {
    type: 'entity',
    entity,
    entries,
  }
}

export function getResetStateMessage(): ApiResetStateMessage {
  return { type: 'reset-state' }
}

export function getApiProjectSettingsMessage(
  settings: Partial<ProjectSettings>
): ApiProjectSettingsMessage {
  return { type: 'project-settings', settings }
}

export function getApiLiveMemoryMessage(
  id: IdType,
  liveMemory: Partial<LiveMemory> | null,
  merge: boolean
): ApiLiveMemoryMessage {
  return {
    type: 'live-memory',
    id,
    state: liveMemory,
    merge,
  }
}

export function getApiLiveChaseMessage(
  id: IdType,
  liveChase: Partial<LiveChase> | null,
  merge: boolean,
  tapped?: boolean
): ApiLiveChaseMessage {
  return {
    type: 'live-chase',
    id,
    state: liveChase,
    merge,
    ...(tapped && { tapped }),
  }
}

export function getApiLiveChaseStepMessage(
  id: IdType,
  liveChase: Partial<LiveChase> = {}
): ApiLiveChaseMessage {
  return {
    type: 'live-chase',
    id,
    state: liveChase,
    merge: true,
    step: true,
  }
}

export function getApiLiveMovementMessage(
  id: IdType,
  liveMovement: Partial<LiveMovement> | null,
  merge: boolean,
  reset?: boolean
): ApiLiveMovementMessage {
  return {
    type: 'live-movement',
    id,
    state: liveMovement,
    merge,
    reset,
  }
}

export interface DmxMasterMessageArgs {
  value?: number
  fade?: number
}

export function getApiDmxMasterMessage({
  value,
  fade,
}: DmxMasterMessageArgs): ApiDmxMasterMessage {
  return {
    type: 'dmx-master',
    value,
    fade,
  }
}

export function getApiPauseMessage(paused: boolean): ApiPauseMessage {
  return {
    type: 'pause',
    paused,
  }
}

export function getApiGlobalSpeedMessage(
  speed: number,
  tapped?: boolean
): ApiGlobalSpeedMessage {
  return {
    type: 'global-speed',
    speed,
    ...(tapped && { tapped }),
  }
}

export function getApiButtonMessage(
  id: IdType,
  down: boolean
): ApiButtonMessage {
  return {
    type: 'button',
    id,
    down,
  }
}

export function getApiSequenceMessage(
  id: IdType,
  control: SequenceControl
): ApiSequenceMessage {
  return {
    type: 'sequence',
    id,
    control,
  }
}
