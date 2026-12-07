import {
  FaderTarget,
  FaderTargetType,
  IdType,
  InputButtonActionsMapping,
  InputDevice,
  InputMapping,
  MasterDataMaps,
  ProgrammableButtonDownAction,
  TapSyncTarget,
  TapSyncTargetType,
} from '@vlight/types'
import { InputControlDefinition, inputDeviceTypes } from '@vlight/controls'
import { useCallback } from 'react'

import { useApiState } from '../../../hooks/api'
import { useShallowEqualMemo } from '../../../hooks/performance'
import { ApiState } from '../../../api/worker/processing'
import { SelectEntry } from '../../../ui/forms/select'
import {
  getLiveChaseTitle,
  getLiveMemoryTitle,
  getLiveMovementTitle,
} from '../../../util/entities'

/** Display names of the fader target types. */
export const faderTargetTypeNames: { [type in FaderTargetType]: string } = {
  memory: 'Memory',
  'live-memory': 'Live Memory',
  'live-chase': 'Live Chase',
  'live-movement': 'Movement',
  'fixture-group': 'Fixture Group',
  fixture: 'Fixture',
  channel: 'DMX Channel',
  'dmx-master': 'DMX Master',
  'global-speed': 'Global Speed',
}

/** Display names of the tap sync target types. */
export const tapSyncTargetTypeNames: { [type in TapSyncTargetType]: string } = {
  'global-speed': 'Global Speed',
  'live-chase': 'Live Chase',
  'live-movement': 'Movement',
  'live-memory': 'Live Memory (Gradient)',
}

type LiveTargetType = Extract<
  FaderTarget,
  { type: 'live-memory' | 'live-chase' | 'live-movement' }
>

/** Selectable properties of live entities, labelled like their faders in the UI. */
export const faderTargetPropertyEntries: {
  [type in LiveTargetType['type']]: SelectEntry<
    Extract<LiveTargetType, { type: type }>['property']
  >[]
} = {
  'live-memory': [
    { value: 'value', label: 'Value' },
    { value: 'gradientSpeed', label: 'Gradient Speed' },
  ],
  'live-chase': [
    { value: 'value', label: 'Value' },
    { value: 'speed', label: 'Speed' },
    { value: 'fade', label: 'Fade' },
    { value: 'light', label: 'Light' },
  ],
  'live-movement': [
    { value: 'scaleX', label: 'Scale X' },
    { value: 'scaleY', label: 'Scale Y' },
    { value: 'rotation', label: 'Rotate' },
    { value: 'rotationOffset', label: 'Rotation Offset' },
    { value: 'spreadX', label: 'Spread X' },
    { value: 'offset', label: 'Time Offset' },
    { value: 'speed', label: 'Speed' },
  ],
}

const liveStateKeys = {
  'live-memory': 'liveMemories',
  'live-chase': 'liveChases',
  'live-movement': 'liveMovements',
} as const

function getLiveEntityTitle(
  type: LiveTargetType['type'],
  id: IdType,
  apiState: Pick<ApiState, 'liveMemories' | 'liveChases' | 'liveMovements'>
): string {
  switch (type) {
    case 'live-memory': {
      const state = apiState.liveMemories[id]
      return state ? getLiveMemoryTitle(id, state) : id
    }
    case 'live-chase': {
      const state = apiState.liveChases[id]
      return state ? getLiveChaseTitle(id, state) : id
    }
    case 'live-movement': {
      const state = apiState.liveMovements[id]
      return state ? getLiveMovementTitle(id, state) : id
    }
  }
}

/**
 * Returns the IDs of all live entities of the given fader target type
 * (empty for other types), and a function to get their display names.
 */
export function useLiveEntityIds(type: FaderTargetType | TapSyncTargetType) {
  const liveMemories = useApiState('liveMemories')
  const liveChases = useApiState('liveChases')
  const liveMovements = useApiState('liveMovements')
  const isLive = type in liveStateKeys
  const states = isLive
    ? { liveMemories, liveChases, liveMovements }[
        liveStateKeys[type as LiveTargetType['type']]
      ]
    : {}
  const allIds = useShallowEqualMemo(Object.keys(states))
  const getDisplayValue = useCallback(
    (id: IdType) =>
      isLive
        ? getLiveEntityTitle(type as LiveTargetType['type'], id, {
            liveMemories,
            liveChases,
            liveMovements,
          })
        : id,
    [type, isLive, liveMemories, liveChases, liveMovements]
  )
  return { allIds, getDisplayValue }
}

function joinNames(ids: IdType[], getName: (id: IdType) => string) {
  if (!ids.length) return '(none)'
  return ids.map(getName).join(', ')
}

/** Returns a short description of a fader target. */
export function describeFaderTarget(
  target: FaderTarget,
  masterDataMaps: MasterDataMaps,
  apiState: Pick<ApiState, 'liveMemories' | 'liveChases' | 'liveMovements'>
): string {
  const typeName = faderTargetTypeNames[target.type]
  switch (target.type) {
    case 'channel':
      return `Channel ${target.channel}`
    case 'dmx-master':
    case 'global-speed':
      return typeName
    case 'fixture':
      return `${target.members.length} Fixtures: ${target.channel}`
    case 'fixture-group':
      return `${joinNames(
        target.ids,
        id => masterDataMaps.fixtureGroups.get(id)?.name ?? id
      )}: ${target.channel}`
    case 'memory':
      return joinNames(
        target.ids,
        id => masterDataMaps.memories.get(id)?.name ?? id
      )
    case 'live-memory':
    case 'live-chase':
    case 'live-movement': {
      const property = (
        faderTargetPropertyEntries[target.type] as SelectEntry<string>[]
      ).find(entry => entry.value === target.property)?.label
      return `${joinNames(target.ids, id =>
        getLiveEntityTitle(target.type, id, apiState)
      )}: ${property ?? target.property}`
    }
  }
}

/** Returns a short description of a tap sync target. */
export function describeTapSyncTarget(
  target: TapSyncTarget,
  apiState: Pick<ApiState, 'liveMemories' | 'liveChases' | 'liveMovements'>
): string {
  if (target.type === 'global-speed') return 'Tap: Global Speed'
  return `Tap: ${joinNames(target.ids, id =>
    getLiveEntityTitle(target.type, id, apiState)
  )}`
}

/** Returns the label or a short description of the mapping of a control. */
export function describeInputMapping(
  mapping: InputMapping,
  masterDataMaps: MasterDataMaps,
  apiState: Pick<ApiState, 'liveMemories' | 'liveChases' | 'liveMovements'>
): string {
  if (mapping.label) return mapping.label
  switch (mapping.type) {
    case 'actions': {
      const count = mapping.down.length + mapping.up.length
      return `${count} Action${count === 1 ? '' : 's'}${mapping.mode === 'toggle' ? ' (toggle)' : ''}`
    }
    case 'button': {
      const button = masterDataMaps.buttons.get(mapping.id)
      return button?.label ?? (mapping.id || '(none)')
    }
    case 'fader':
      return describeFaderTarget(mapping.target, masterDataMaps, apiState)
    case 'tap-sync':
      return describeTapSyncTarget(mapping.target, apiState)
  }
}

/** Whether the mapping can be applied to the given control. */
export function isMappingCompatible(
  mapping: InputMapping,
  control: InputControlDefinition
): boolean {
  return (control.kind === 'button') === (mapping.type !== 'fader')
}

/**
 * Returns a copy of the mapping for the given control,
 * without properties the control does not support.
 */
export function adaptMappingToControl(
  mapping: InputMapping,
  control: InputControlDefinition
): InputMapping {
  const copy = structuredClone(mapping)
  if (copy.type !== 'fader' && control.led !== 'rgb') delete copy.color
  return copy
}

/** Returns the display name of an input device. */
export function getInputDeviceName(device: InputDevice): string {
  return device.name ?? inputDeviceTypes[device.type]?.name ?? device.id
}

/**
 * Returns an actions mapping with the given actions added to the press actions.
 *
 * Other button mappings are replaced, keeping their label and color.
 */
export function addActionsToButtonMapping(
  mapping: InputMapping | undefined,
  actions: ProgrammableButtonDownAction[]
): InputButtonActionsMapping {
  if (mapping?.type === 'actions') {
    return { ...mapping, down: [...mapping.down, ...actions] }
  }
  const buttonMapping = mapping?.type !== 'fader' ? mapping : undefined
  return {
    type: 'actions',
    ...(buttonMapping?.label && { label: buttonMapping.label }),
    ...(buttonMapping?.color && { color: buttonMapping.color }),
    down: actions,
    up: [],
  }
}
