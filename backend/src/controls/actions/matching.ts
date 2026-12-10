import { Action, IdType } from '@vlight/types'
import {
  globalSpeedMax,
  globalSpeedMin,
  mapFixtureList,
} from '@vlight/controls'
import {
  assertNever,
  deepEqual,
  ensureBetween,
  getPathValue,
} from '@vlight/utils'

import { masterData, masterDataMaps } from '../../services/masterdata'
import { buttonStates } from '../buttons/state'

import {
  channelsAdapter,
  dmxMasterAdapter,
  dmxMasterId,
  fixtureGroupsAdapter,
  fixturesAdapter,
  globalSpeedAdapter,
  globalSpeedId,
  liveChasesAdapter,
  liveMemoriesAdapter,
  liveMovementsAdapter,
  memoriesAdapter,
  pauseAdapter,
  pauseId,
  sequencesAdapter,
  StateAdapter,
} from './adapters'
import { getChangePaths, getLiveEntityStateToApply } from '.'

/**
 * Result of checking whether the current state matches an action:
 * `undefined` if it cannot be determined, e.g. for relative changes.
 */
type MatchResult = boolean | undefined

/** Tolerance when comparing speeds, which may suffer from rounding errors. */
const speedTolerance = 1e-6

/**
 * Combines the results of multiple checks:
 * Matches if all checks that can be determined match, and at least one can be determined.
 */
function combine(results: Iterable<MatchResult>): MatchResult {
  let result: MatchResult
  for (const entry of results) {
    if (entry === false) return false
    if (entry) result = true
  }
  return result
}

/**
 * Checks whether the state of an entity contains the given state.
 *
 * Only the values contained in the given state are compared,
 * also for non-partial actions, as the omitted values are not relevant to the user.
 */
function entityMatches<T extends object>(
  adapter: StateAdapter<T>,
  id: IdType,
  state: Partial<T>
): MatchResult {
  const current = adapter.get(id)
  if (!current) return undefined
  const paths = getChangePaths(state, current)
  if (paths.length === 0) return undefined
  return paths.every(path =>
    deepEqual(getPathValue(current, path), getPathValue(state, path))
  )
}

function entitiesMatch<T extends object>(
  adapter: StateAdapter<T>,
  ids: IdType[],
  state: Partial<T> | undefined
): MatchResult {
  if (!state) return undefined
  return combine(ids.map(id => entityMatches(adapter, id, state)))
}

/** Checks whether all entities of the given adapter fulfill the given condition. */
function allEntitiesMatch<T extends object>(
  adapter: StateAdapter<T>,
  condition: (state: T) => boolean
): boolean {
  return adapter.getIds().every(id => {
    const state = adapter.get(id)
    return state === undefined || condition(state)
  })
}

function isEverythingOff(): boolean {
  const isOff = (state: { on: boolean }) => !state.on
  return (
    // only channels above 0 are returned
    channelsAdapter.getIds().length === 0 &&
    allEntitiesMatch(fixturesAdapter, isOff) &&
    allEntitiesMatch(fixtureGroupsAdapter, isOff) &&
    allEntitiesMatch(memoriesAdapter, isOff) &&
    allEntitiesMatch(liveMemoriesAdapter, isOff) &&
    allEntitiesMatch(liveChasesAdapter, isOff) &&
    allEntitiesMatch(liveMovementsAdapter, isOff)
  )
}

function isEverythingStopped(): boolean {
  const isStopped = (state: { stopped: boolean }) => state.stopped
  return (
    allEntitiesMatch(liveChasesAdapter, isStopped) &&
    allEntitiesMatch(liveMovementsAdapter, isStopped) &&
    allEntitiesMatch(liveMemoriesAdapter, state => !state.gradientMovement) &&
    allEntitiesMatch(sequencesAdapter, state => state.status === 'stopped')
  )
}

function isPaused(): boolean {
  return pauseAdapter.get(pauseId)!.paused
}

function speedMatches(speed: number): boolean {
  const current = globalSpeedAdapter.get(globalSpeedId)!.speed
  const target = ensureBetween(speed, globalSpeedMax, globalSpeedMin)
  return Math.abs(current - target) < speedTolerance
}

const sequenceControlStatus = {
  start: 'running',
  pause: 'paused',
  stop: 'stopped',
} as const

/**
 * Checks whether a programmable button is active, or the current state
 * matches its down actions.
 */
function buttonActiveOrMatches(id: IdType, visiting: Set<string>): MatchResult {
  const button = masterDataMaps.buttons.get(id)
  if (!button) return undefined
  if (buttonStates.get(id)) return true
  return actionsMatchInternal(button.down, visiting, `button:${id}`) ?? false
}

function actionsMatchInternal(
  actions: Action[],
  visiting: Set<string>,
  key: string
): MatchResult {
  // e.g. buttons that (indirectly) press themselves
  if (visiting.has(key)) return undefined
  visiting.add(key)
  try {
    return combine(
      actions.map(action => actionMatchesInternal(action, visiting))
    )
  } finally {
    visiting.delete(key)
  }
}

function actionMatchesInternal(
  action: Action,
  visiting: Set<string>
): MatchResult {
  switch (action.type) {
    case 'channels':
      return combine(
        Object.entries(action.channels ?? {}).map(([channel, value]) =>
          entityMatches(channelsAdapter, channel, { value })
        )
      )

    case 'dmx-master':
      return action.value === undefined
        ? undefined
        : entityMatches(dmxMasterAdapter, dmxMasterId, { value: action.value })

    case 'global-speed':
      return action.speed === undefined ? undefined : speedMatches(action.speed)

    case 'global': {
      const { control } = action
      switch (control) {
        case 'all-off':
          return isEverythingOff()
        case 'stop-all':
          return isEverythingStopped()
        case 'pause':
          return isPaused()
        case 'resume':
          return !isPaused()
        // relative changes
        case 'toggle-pause':
        case 'double-speed':
        case 'half-speed':
          return undefined
        default:
          assertNever(control)
          return undefined
      }
    }

    case 'fixture':
      return entitiesMatch(
        fixturesAdapter,
        mapFixtureList(action.members ?? [], { masterData, masterDataMaps }),
        action.state
      )

    case 'fixture-group':
      return entitiesMatch(fixtureGroupsAdapter, action.ids ?? [], action.state)

    case 'memory':
      return entitiesMatch(memoriesAdapter, action.ids ?? [], action.state)

    // stepping and resetting are one-time controls, and cannot be checked
    case 'live-memory':
    case 'live-chase':
    case 'live-movement': {
      const adapter: StateAdapter = {
        'live-memory': liveMemoriesAdapter,
        'live-chase': liveChasesAdapter,
        'live-movement': liveMovementsAdapter,
      }[action.type]
      return entitiesMatch(
        adapter,
        action.ids ?? [],
        getLiveEntityStateToApply(action.state ?? {}, !!action.partial)
      )
    }

    case 'sequence': {
      const { control } = action
      if (control !== 'start' && control !== 'pause' && control !== 'stop') {
        // toggling and restarting depend on the previous state,
        // and the next step is a one-time control
        return undefined
      }
      return entitiesMatch(sequencesAdapter, action.ids ?? [], {
        status: sequenceControlStatus[control],
      })
    }

    case 'button':
      return combine(
        (action.ids ?? []).map(id =>
          action.down
            ? buttonActiveOrMatches(id, visiting)
            : masterDataMaps.buttons.has(id)
              ? !buttonStates.get(id)
              : undefined
        )
      )

    case 'action':
      return combine(
        (action.ids ?? []).map(id => {
          const namedAction = masterDataMaps.actions.get(id)
          if (!namedAction) return undefined
          return actionsMatchInternal([namedAction], visiting, `action:${id}`)
        })
      )

    default:
      assertNever(action)
      return undefined
  }
}

/**
 * Checks whether the current state matches the state the given action would set,
 * without applying it.
 *
 * Returns `undefined` if this cannot be determined, e.g. for relative changes like
 * doubling the speed, or if the action does not change anything.
 */
export function actionMatches(action: Action): MatchResult {
  return actionMatchesInternal(action, new Set())
}

/**
 * Checks whether the current state matches the state the given actions would set,
 * without applying them.
 *
 * Actions that cannot be checked (see {@link actionMatches}) are ignored.
 * If none of the actions can be checked, they do not match.
 */
export function actionsMatch(actions: Action[]): boolean {
  return combine(actions.map(actionMatches)) ?? false
}

/**
 * Checks whether the current state matches the state the down actions
 * of the given programmable button would set (see {@link actionsMatch}).
 */
export function buttonMatches(id: IdType): boolean {
  const button = masterDataMaps.buttons.get(id)
  if (!button) return false
  return actionsMatchInternal(button.down, new Set(), `button:${id}`) ?? false
}
