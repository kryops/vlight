import { mapFixtureList } from '@vlight/controls'
import { Action, IdType, MasterDataWithMaps } from '@vlight/types'
import { assertNever, isUnique } from '@vlight/utils'

import { ApiState } from '../../../../../api/worker/processing'
import { SelectEntry } from '../../../../../ui/forms/select'
import {
  getLiveChaseTitle,
  getLiveMemoryTitle,
  getLiveMovementTitle,
} from '../../../../../util/entities'

import { actionTypeNames, getStateChangePaths } from './action-utils'
import {
  buttonDownEntries,
  globalControlEntries,
  sequenceControlEntries,
} from './global-action-editors'

/** The maximum number of names displayed before abbreviating. */
const maxNames = 3

type LiveStates = Pick<
  ApiState,
  'liveMemories' | 'liveChases' | 'liveMovements'
>

function formatNames(ids: IdType[], getName: (id: IdType) => string): string {
  if (!ids.length) return '(none)'
  const names = ids.slice(0, maxNames).map(getName).join(', ')
  return ids.length > maxNames ? `${names} (+${ids.length - maxNames})` : names
}

function getLabel<T>(entries: SelectEntry<T>[], value: T): string {
  return entries.find(entry => entry.value === value)?.label ?? String(value)
}

/** Formats the keys of a (partial) entity state, e.g. `on, channels M/R`. */
function formatStateKeys(state: object | undefined): string {
  const paths = getStateChangePaths(state ?? {})
  if (!paths.length) return 'no changes'
  const keys: string[] = []
  const channels: string[] = []
  for (const path of paths) {
    if (path[0] === 'channels' && path.length === 2) {
      channels.push(path[1].toUpperCase())
    } else keys.push(path[0])
  }
  if (channels.length) keys.push(`channels ${channels.join('/')}`)
  return keys.filter(isUnique).join(', ')
}

function formatSeconds(value: number): string {
  return `${value.toFixed(2)}s`
}

/**
 * Formats the fade options of an action.
 *
 * Fading for 0 seconds is the same as not fading, but the revert fade
 * defaults to the fade, so it is displayed whenever it differs.
 */
function formatFadeOptions({
  fade,
  revertFade,
}: {
  fade?: number
  revertFade?: number
}): Array<string | undefined> {
  return [
    fade ? `fade ${formatSeconds(fade)}` : undefined,
    revertFade !== undefined && revertFade !== (fade ?? 0)
      ? `revert fade ${formatSeconds(revertFade)}`
      : undefined,
  ]
}

function getDetails(
  action: Action,
  { masterData, masterDataMaps }: MasterDataWithMaps,
  liveStates: LiveStates
): Array<string | undefined> {
  switch (action.type) {
    case 'fixture':
      return [
        formatNames(
          mapFixtureList(action.members ?? [], { masterData, masterDataMaps }),
          id => masterDataMaps.fixtures.get(id)?.name ?? id
        ),
        formatStateKeys(action.state),
        ...formatFadeOptions(action),
      ]
    case 'fixture-group':
      return [
        formatNames(
          action.ids ?? [],
          id => masterDataMaps.fixtureGroups.get(id)?.name ?? id
        ),
        formatStateKeys(action.state),
        ...formatFadeOptions(action),
      ]
    case 'memory':
      return [
        formatNames(
          action.ids ?? [],
          id => masterDataMaps.memories.get(id)?.name ?? id
        ),
        formatStateKeys(action.state),
        ...formatFadeOptions(action),
      ]
    case 'live-memory':
      return [
        formatNames(action.ids ?? [], id => {
          const state = liveStates.liveMemories[id]
          return state ? getLiveMemoryTitle(id, state) : id
        }),
        formatStateKeys(action.state),
        ...formatFadeOptions(action),
      ]
    case 'live-chase':
      return [
        formatNames(action.ids ?? [], id => {
          const state = liveStates.liveChases[id]
          return state ? getLiveChaseTitle(id, state) : id
        }),
        formatStateKeys(action.state),
        action.step ? 'step' : undefined,
        ...formatFadeOptions(action),
      ]
    case 'live-movement':
      return [
        formatNames(action.ids ?? [], id => {
          const state = liveStates.liveMovements[id]
          return state ? getLiveMovementTitle(id, state) : id
        }),
        formatStateKeys(action.state),
        action.reset ? 'reset to center' : undefined,
      ]
    case 'channels': {
      const entries = Object.entries(action.channels ?? {})
      if (!entries.length) return ['no changes']
      return [
        entries.map(([channel, value]) => `${channel} → ${value}`).join(', '),
        ...formatFadeOptions(action),
      ]
    }
    case 'dmx-master':
      return [
        action.value === undefined ? 'no changes' : String(action.value),
        // a fade of 0 is displayed, as it also resets the DMX master fade
        action.fade === undefined
          ? undefined
          : `fade ${formatSeconds(action.fade)}`,
      ]
    case 'global-speed':
      return [
        action.speed === undefined ? 'no changes' : formatSeconds(action.speed),
      ]
    case 'global':
      return [getLabel(globalControlEntries, action.control)]
    case 'sequence':
      return [
        getLabel(sequenceControlEntries, action.control),
        formatNames(
          action.ids ?? [],
          id => masterDataMaps.sequences.get(id)?.name ?? id
        ),
      ]
    case 'button':
      return [
        getLabel(buttonDownEntries, !!action.down),
        formatNames(
          action.ids ?? [],
          id => masterDataMaps.buttons.get(id)?.label ?? id
        ),
      ]
    case 'action':
      return [
        formatNames(
          action.ids ?? [],
          id => masterDataMaps.actions.get(id)?.name ?? id
        ),
      ]
    default:
      assertNever(action)
      return []
  }
}

/**
 * Returns a short, single-line description of an action,
 * e.g. `Memories: Intro, Verse · on, value · fade 2s`.
 */
export function describeAction(
  action: Action,
  masterDataAndMaps: MasterDataWithMaps,
  liveStates: LiveStates
): string {
  const details = getDetails(action, masterDataAndMaps, liveStates).filter(
    Boolean
  )
  return `${actionTypeNames[action.type]}: ${details.join(' · ')}`
}
