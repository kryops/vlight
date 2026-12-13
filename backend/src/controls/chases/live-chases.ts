import {
  getLiveChaseFade,
  getLiveChaseFixtureStates,
  getLiveChaseSpeed,
  getStepAlignmentShift,
  LiveChaseProgress,
  mapFixtureMemberList,
} from '@vlight/controls'
import { ApiLiveChaseMessage, IdType, LiveChase } from '@vlight/types'
import { dictionaryToMap, logger, mergeObjects } from '@vlight/utils'

import { handleApiMessage } from '../../services/api'
import { registerApiMessageHandler } from '../../services/api/registry'
import { masterData, masterDataMaps } from '../../services/masterdata'
import { getPersistedState } from '../../services/state'
import {
  createUniverse,
  isUniverseActive,
  isUniverseEmpty,
  overwriteUniverse,
  removeUniverse,
  setUniverseOutput,
  Universe,
  setUniverseChannels,
  setUniverseChannelsFrom,
  setUniverseOverride,
  stopUniverseChannelFades,
} from '../../services/universe'
import { getChannelFromUniverseIndex } from '../../services/universe/utils'
import { controlRegistry } from '../registry'
import {
  getGlobalSpeed,
  getGlobalBeatAnchor,
  isPaused,
  registerGlobalBeatHandler,
  registerGlobalSpeedHandler,
  registerPauseHandler,
} from '../global'
import {
  addAllFixturesToOverrideWeights,
  createOverrideWeights,
  getOverrideScope,
} from '../override'

/** Time in seconds by which step fades finish early (1.5 fade intervals). */
const stepFadeLeadTime = 0.03

/** A map containing all defined live chases. */
export const liveChases: Map<IdType, LiveChase> = new Map()

interface LiveChasePreparedState {
  /** The computed DMX universe state for the current step. */
  fullUniverse: Universe

  /**
   * The time this state was computed (in ms), or the time the step was scheduled for.
   * The next step is scheduled relative to it.
   */
  computedTime: number

  /**
   * The progress of the chase, to be carried over to the next step.
   * Reset when the selection changes substantially.
   */
  progress: LiveChaseProgress | undefined

  /** The members that are active in the current step. */
  activeMembers: string[]
}

/** Changes to these properties are applied directly when the chase is turned off. */
const recomputeWhenOffKeys: (keyof LiveChase)[] = [
  'colors',
  'light',
  'colorMode',
  'colorSelection',
  'order',
  'orderDirection',
  'orderAdvance',
  'orderEdges',
  'mirror',
]

/** Changes to these properties restart the selection from the beginning. */
const resetProgressKeys: (keyof LiveChase)[] = [
  'order',
  'orderDirection',
  'orderEdges',
  'mirror',
]

const preparedStates: Map<IdType, LiveChasePreparedState> = new Map()

/** A step the chase advanced by. */
export interface LiveChaseStep {
  /** Index of the step, counting up from the first step. */
  index: number

  /** Time of the step (in ms). */
  time: number
}

/** The last step of each chase, e.g. to flash tap sync buttons. */
const lastSteps: Map<IdType, LiveChaseStep> = new Map()

/** Returns the last step the given chase advanced by. */
export function getLiveChaseLastStep(id: IdType): LiveChaseStep | undefined {
  return lastSteps.get(id)
}

/**
 * The outgoing DMX universes for all live chases.
 * Unlike the {@link LiveChasePreparedState.fullUniverse}, these universes may be faded.
 */
const outgoingUniverses: Map<IdType, Universe> = new Map()

/**
 * The override weights of the {@link outgoingUniverses}.
 * Only applied if the chase does not merge with other controls (see {@link LiveChase.mixing}).
 */
const overrideWeights: Map<IdType, Universe> = new Map()

/** Shortest time between two steps in ms (25 fps). */
const minStepInterval = 40

/** Timers for the next step of the chases. */
const stepTimers: Map<IdType, ReturnType<typeof setTimeout>> = new Map()

function prepareLiveChase(
  liveChase: LiveChase,
  previousState: LiveChasePreparedState | undefined,
  advance: boolean,
  time: number
): LiveChasePreparedState {
  const { fixtureStates, progress } = getLiveChaseFixtureStates(
    liveChase,
    { masterData, masterDataMaps },
    previousState?.progress,
    advance
  )

  return {
    fullUniverse: createUniverse(fixtureStates),
    computedTime: time,
    progress,
    activeMembers: Object.keys(fixtureStates),
  }
}

/**
 * Computes the override weights for the given active members,
 * or `null` if the chase merges with other controls.
 */
function getTargetOverrideWeights(
  liveChase: LiveChase,
  activeMembers: string[]
): Universe | null {
  const mixing = liveChase.mixing ?? 'merge'
  if (mixing === 'merge') return null

  const scope = getOverrideScope(
    liveChase.colors.flatMap(color => Object.keys(color.channels))
  )

  if (mixing === 'override') return createOverrideWeights(activeMembers, scope)

  // swop: override all fixtures, so only the chase is visible
  const members = mapFixtureMemberList(liveChase.members, {
    masterData,
    masterDataMaps,
  })
  const weights = createOverrideWeights(members, scope)
  addAllFixturesToOverrideWeights(weights, 'look')
  return weights
}

/**
 * Applies the chase's mixing mode, and directly applies the override weights
 * for the current step.
 */
function applyMixing(id: IdType) {
  const liveChase = liveChases.get(id)
  const universe = outgoingUniverses.get(id)
  const weights = overrideWeights.get(id)
  if (!liveChase || !universe || !weights) return

  const targetWeights = getTargetOverrideWeights(
    liveChase,
    preparedStates.get(id)?.activeMembers ?? []
  )
  stopUniverseChannelFades(weights)
  if (targetWeights) overwriteUniverse(weights, targetWeights)
  // swop always blacks out everything else, independent of the chase's value
  setUniverseOverride(
    universe,
    targetWeights ? weights : null,
    liveChase.mixing === 'swop'
  )
}

/** Stops all running fades of the chase's universes. */
function stopFades(id: IdType) {
  const universe = outgoingUniverses.get(id)
  if (universe) stopUniverseChannelFades(universe)
  const weights = overrideWeights.get(id)
  if (weights) stopUniverseChannelFades(weights)
}

/**
 * Computes the chase's state for the next step.
 *
 * @param advance `false` to recompute the current step after changes to the chase
 *   (only relevant for ordered selection and sequential colors)
 * @param time the time of the step (in ms), i.e. when it was scheduled for
 */
function recomputeLiveChase(id: IdType, advance = true, time = Date.now()) {
  logger.debug('recomputing live chase', id)

  const liveChase = liveChases.get(id)
  if (!liveChase) return

  const universe = outgoingUniverses.get(id)!
  const weights = overrideWeights.get(id)!
  const preparedState = prepareLiveChase(
    liveChase,
    preparedStates.get(id),
    advance,
    time
  )
  preparedStates.set(id, preparedState)
  if (advance) {
    lastSteps.set(id, {
      index: (lastSteps.get(id)?.index ?? -1) + 1,
      time: preparedState.computedTime,
    })
  }
  const { fullUniverse, activeMembers } = preparedState
  const targetWeights = getTargetOverrideWeights(liveChase, activeMembers)

  // We directly apply the new state if the chase
  // - does not fade
  // - is turned off and not fading out (so the new state will be visible when turning it on again)
  // - is newly created
  const fade = getLiveChaseFade(liveChase, getGlobalSpeed())
  if (
    fade &&
    (liveChase.on || isUniverseActive(universe)) &&
    !isUniverseEmpty(universe)
  ) {
    // Each step fades from the current values in the full fade time,
    // finishing a bit early to reach the target when the fade time equals the step time
    const fadeOptions = {
      fade: fade - stepFadeLeadTime,
      restart: true,
    }

    if (liveChase.mixing === 'override' && targetWeights) {
      // Inactive members keep their values while their weights fade out, so the
      // other controls show through. Members that are not visible yet jump to
      // their new values directly while their weights fade in.
      const instantValues: [number, number][] = []
      const fadedValues: [number, number][] = []
      targetWeights.forEach((weight, index) => {
        if (weight === 0) return
        const entry: [number, number] = [
          getChannelFromUniverseIndex(index),
          fullUniverse[index],
        ]
        if (weights[index] === 0) instantValues.push(entry)
        else fadedValues.push(entry)
      })
      setUniverseChannels(universe, instantValues)
      setUniverseChannels(universe, fadedValues, fadeOptions)
    } else {
      setUniverseChannelsFrom(universe, fullUniverse, fadeOptions)
    }

    if (targetWeights) {
      setUniverseChannelsFrom(weights, targetWeights, fadeOptions)
    }
  } else {
    stopFades(id)
    overwriteUniverse(universe, fullUniverse)
    if (targetWeights) overwriteUniverse(weights, targetWeights)
  }
}

/**
 * Returns the time of the next step of the chase (in ms).
 *
 * Chases that are synced to the global speed stay on the global beat grid.
 */
function getNextStepTime(id: IdType, liveChase: LiveChase): number {
  const globalSpeed = getGlobalSpeed()
  const speed = getLiveChaseSpeed(liveChase, globalSpeed)
  const lastStepTime = preparedStates.get(id)?.computedTime ?? Date.now()
  const next = lastStepTime + Math.max(speed * 1000, minStepInterval)
  if (!liveChase.globalSpeed) return next

  const shift = getStepAlignmentShift(
    (next - getGlobalBeatAnchor()) / 1000,
    speed,
    globalSpeed
  )
  return next - shift * 1000
}

/**
 * Applies the next step of the chase, and schedules the one after.
 *
 * @param time the time the step was scheduled for (in ms)
 */
function step(id: IdType, time: number) {
  stepTimers.delete(id)
  recomputeLiveChase(id, true, time)
  const liveChase = liveChases.get(id)
  if (liveChase) scheduleNextStep(id, liveChase)
}

/**
 * Schedules the next step of the chase in the configured speed.
 *
 * The steps are scheduled for absolute times (relative to the last step),
 * so they do not drift when the timers are late.
 * A step that is already due is applied immediately.
 *
 * Does nothing while paused, the step is scheduled when resuming.
 */
function scheduleNextStep(id: IdType, liveChase: LiveChase) {
  cancelNextStep(id)
  if (isPaused()) return

  const next = getNextStepTime(id, liveChase)
  const now = Date.now()
  if (next <= now) step(id, now)
  else
    stepTimers.set(
      id,
      setTimeout(() => step(id, next), next - now)
    )
}

/**
 * Shifts the steps of a running chase so that a step falls on the current time,
 * e.g. the last tap of tap sync.
 *
 * Chases synced to the global speed follow the global beat instead.
 */
function alignLiveChaseToNow(id: IdType, liveChase: LiveChase) {
  const preparedState = preparedStates.get(id)
  if (!isRunning(liveChase) || isPaused() || !preparedState) return

  if (!liveChase.globalSpeed) {
    const shift = getStepAlignmentShift(
      (Date.now() - preparedState.computedTime) / 1000,
      getLiveChaseSpeed(liveChase, getGlobalSpeed())
    )
    preparedStates.set(id, {
      ...preparedState,
      computedTime: preparedState.computedTime + shift * 1000,
    })
  }
  scheduleNextStep(id, liveChase)
}

/** Cancels the next step of the given chase. */
function cancelNextStep(id: IdType) {
  const timer = stepTimers.get(id)
  if (timer) clearTimeout(timer)
  stepTimers.delete(id)
}

function stopAndturnOffLiveChase(id: string) {
  handleApiMessage({
    type: 'live-chase',
    id,
    state: {
      on: false,
      stopped: true,
    },
    merge: true,
  })
}

function deleteLiveChase(id: IdType) {
  liveChases.delete(id)
  cancelNextStep(id)
  removeOutgoingUniverse(id)
  preparedStates.delete(id)
  lastSteps.delete(id)
}

function removeOutgoingUniverse(id: IdType) {
  const universe = outgoingUniverses.get(id)
  if (universe) {
    removeUniverse(universe)
    setUniverseOverride(universe, null)
  }
  stopFades(id)
  outgoingUniverses.delete(id)
  overrideWeights.delete(id)
}

function handleLiveChaseApiMessage(message: ApiLiveChaseMessage): boolean {
  const id = message.id

  const existing = liveChases.get(id)

  if (message.state === null) {
    deleteLiveChase(id)
    return true
  }

  const liveChase = message.merge
    ? mergeObjects(existing, message.state)
    : (message.state as LiveChase)

  liveChases.set(id, liveChase)

  if (!existing) {
    outgoingUniverses.set(id, createUniverse())
    overrideWeights.set(id, createUniverse())
  }
  const universe = outgoingUniverses.get(id)!

  if (!existing || message.state.mixing !== undefined) applyMixing(id)

  const preparedState = preparedStates.get(id)
  if (
    preparedState &&
    resetProgressKeys.some(key => message.state?.[key] !== undefined)
  ) {
    preparedStates.set(id, { ...preparedState, progress: undefined })
  }

  if (!liveChase.on) {
    const stop = () => {
      cancelNextStep(id)
      stopFades(id)
    }

    // The chase keeps running while fading out
    const fadingOut = setUniverseOutput(universe, {
      on: false,
      fade: message.fade,
      onFadedOut: () => {
        if (!liveChases.get(id)?.on) stop()
      },
    })
    if (!fadingOut) stop()

    // we recompute the chase here on substantial changes so they will be reflected right when it is turned on again
    if (
      message.step ||
      recomputeWhenOffKeys.some(key => message.state?.[key] !== undefined)
    ) {
      recomputeLiveChase(id, !!message.step)
    }

    return true
  }

  // Only recompute the chase here when it's new or stepped manually,
  // otherwise we would flicker lots of colors when fading, changing speed or colors
  if (isUniverseEmpty(universe) || message.step)
    recomputeLiveChase(id, !!message.step)
  setUniverseOutput(universe, {
    on: true,
    masterValue: liveChase.value,
    fade: message.fade,
  })

  if (liveChase.stopped) {
    cancelNextStep(id)
    // We allow fading when stepping manually.
    // For the fade from a manual step to continue when other changes are made, we only actually stop
    // fading right when the chase is stopped.
    if (!message.step && !existing?.stopped) stopFades(id)
  } else if (
    !existing?.on ||
    existing?.stopped ||
    getLiveChaseSpeed(existing, getGlobalSpeed()) !==
      getLiveChaseSpeed(liveChase, getGlobalSpeed()) ||
    // re-align existing interval with step tap
    message.step
  ) {
    scheduleNextStep(id, liveChase)
  }

  if (message.tapped) alignLiveChaseToNow(id, liveChase)

  // Single mode: stop and turn off all other single mode chases when starting this one
  if (
    liveChase.single &&
    !liveChase.burst &&
    ((!existing?.on && liveChase.on) ||
      (existing?.stopped && !liveChase.stopped))
  ) {
    for (const [otherId, otherChase] of liveChases.entries()) {
      if (otherId !== id && otherChase.single && otherChase.on) {
        stopAndturnOffLiveChase(otherId)
      }
    }
  }

  return true
}

function isRunning(liveChase: LiveChase) {
  return liveChase.on && !liveChase.stopped
}

function handlePauseChange(paused: boolean) {
  if (paused) {
    ;[...stepTimers.keys()].forEach(cancelNextStep)
    return
  }

  // If the next step is already due, it is applied immediately
  for (const [id, liveChase] of liveChases) {
    const universe = outgoingUniverses.get(id)
    const fadingOut = !!universe && isUniverseActive(universe)
    if (isRunning(liveChase) || (fadingOut && !liveChase.stopped))
      scheduleNextStep(id, liveChase)
  }
}

/**
 * Reschedules the next step of all running chases that are synced to the global speed,
 * when the global speed changes or the global beat is tapped.
 */
function rescheduleGlobalSpeedChases() {
  if (isPaused()) return

  for (const [id, liveChase] of liveChases) {
    if (!liveChase.globalSpeed || !stepTimers.has(id)) continue
    scheduleNextStep(id, liveChase)
  }
}

function reload(reloadState?: boolean) {
  if (!reloadState) return

  liveChases.clear()
  preparedStates.clear()
  ;[...outgoingUniverses.keys()].forEach(removeOutgoingUniverse)
  ;[...stepTimers.keys()].forEach(cancelNextStep)
}

export function initLiveChases(): void {
  controlRegistry.register({ reload })
  registerPauseHandler(handlePauseChange)
  registerGlobalSpeedHandler(rescheduleGlobalSpeedChases)
  registerGlobalBeatHandler(rescheduleGlobalSpeedChases)
  registerApiMessageHandler('live-chase', handleLiveChaseApiMessage)

  for (const [id, liveChase] of dictionaryToMap(
    getPersistedState().liveChases
  )) {
    handleLiveChaseApiMessage({ type: 'live-chase', id, state: liveChase })
  }
}
