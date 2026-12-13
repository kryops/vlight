import {
  GlobalSpeedSync,
  IdType,
  LiveChase,
  TapSyncTarget,
} from '@vlight/types'
import {
  getLiveChaseFadeRatio,
  getLiveChaseSpeed,
  globalSpeedMax,
  globalSpeedMin,
  liveChaseMaxSpeed,
  liveChaseMinSpeed,
  liveMemoryGradientMaxSpeed,
  liveMemoryGradientMinSpeed,
  liveMovementMaxSpeed,
  liveMovementMinSpeed,
  isBeatFlashActive,
  isStepFlashActive,
  registerTap,
} from '@vlight/controls'
import { assertNever, ensureBetween } from '@vlight/utils'

import { handleApiMessage } from '../services/api'
import { liveMemories } from '../controls/memories'
import {
  getLiveChaseLastStep,
  liveChases,
} from '../controls/chases/live-chases'
import { liveMovements } from '../controls/movements/live-movements'
import {
  getGlobalBeatAnchor,
  getGlobalSpeed,
  isPaused,
} from '../controls/global'

/** Times of the previous taps (in ms) by tap sync ID. */
const tapTimes = new Map<string, number[]>()

function setGlobalSpeed(speed: number) {
  handleApiMessage({
    type: 'global-speed',
    speed: ensureBetween(speed, globalSpeedMax, globalSpeedMin),
    tapped: true,
  })
}

/**
 * Applies a tapped speed to the given live entities.
 *
 * Like in the UI, entities that are synced to the global speed sync the global speed instead.
 */
function applyToLiveEntities<T extends GlobalSpeedSync>(
  states: Map<IdType, T>,
  ids: IdType[],
  speed: number,
  getChange: (state: T, speed: number) => Partial<T>,
  update: (id: IdType, change: Partial<T>) => void
) {
  let globalSpeedSynced = false
  for (const id of ids) {
    const state = states.get(id)
    if (!state) continue
    if (state.globalSpeed) {
      if (!globalSpeedSynced) setGlobalSpeed(speed)
      globalSpeedSynced = true
    } else {
      update(id, getChange(state, speed))
    }
  }
}

function getLiveChaseSpeedChange(
  state: LiveChase,
  speed: number
): Partial<LiveChase> {
  const change = {
    speed: ensureBetween(speed, liveChaseMaxSpeed, liveChaseMinSpeed),
  }
  // keep the fade ratio when the fade is locked to the speed (like in the UI)
  return state.fadeLockedToSpeed && state.fadeRatio === undefined
    ? { ...change, fadeRatio: getLiveChaseFadeRatio(state) }
    : change
}

/** Sets the speed of the given tap sync target. */
export function applyTapSyncSpeed(target: TapSyncTarget, speed: number): void {
  switch (target.type) {
    case 'global-speed':
      setGlobalSpeed(speed)
      return

    case 'live-chase':
      applyToLiveEntities(
        liveChases,
        target.ids ?? [],
        speed,
        getLiveChaseSpeedChange,
        (id, state) =>
          handleApiMessage({
            type: 'live-chase',
            id,
            state,
            merge: true,
            tapped: true,
          })
      )
      return

    case 'live-movement':
      applyToLiveEntities(
        liveMovements,
        target.ids ?? [],
        speed,
        (_, newSpeed) => ({
          speed: ensureBetween(
            newSpeed,
            liveMovementMaxSpeed,
            liveMovementMinSpeed
          ),
        }),
        (id, state) =>
          handleApiMessage({ type: 'live-movement', id, state, merge: true })
      )
      return

    case 'live-memory':
      applyToLiveEntities(
        liveMemories,
        target.ids ?? [],
        speed,
        (_, newSpeed) => ({
          gradientSpeed: ensureBetween(
            newSpeed,
            liveMemoryGradientMaxSpeed,
            liveMemoryGradientMinSpeed
          ),
        }),
        (id, state) =>
          handleApiMessage({ type: 'live-memory', id, state, merge: true })
      )
      return

    default:
      assertNever(target)
  }
}

/**
 * Registers a tap of the tap sync with the given ID,
 * and applies the resulting speed to the target.
 */
export function tapSync(
  id: string,
  target: TapSyncTarget,
  now = Date.now()
): void {
  const { taps, speed } = registerTap(tapTimes.get(id) ?? [], now)
  tapTimes.set(id, taps)
  if (speed) applyTapSyncSpeed(target, speed)
}

/** Forgets the previous taps of all tap syncs that do not match the given filter. */
export function forgetTaps(keep?: (id: string) => boolean): void {
  for (const id of tapTimes.keys()) {
    if (!keep?.(id)) tapTimes.delete(id)
  }
}

/**
 * Returns whether a tap sync button should flash at the given time:
 * - global speed: on each beat
 * - live chase: on each step of the first chase that is turned on
 *
 * Fast speeds only flash every n-th beat/step.
 */
export function isTapSyncFlashing(
  target: TapSyncTarget,
  now = Date.now()
): boolean {
  switch (target.type) {
    case 'global-speed':
      if (isPaused()) return false
      return isBeatFlashActive(
        (now - getGlobalBeatAnchor()) / 1000,
        getGlobalSpeed()
      )

    case 'live-chase': {
      const id = target.ids?.find(id => liveChases.get(id)?.on)
      const liveChase = id === undefined ? undefined : liveChases.get(id)
      const lastStep = id === undefined ? undefined : getLiveChaseLastStep(id)
      if (!liveChase || !lastStep) return false
      return isStepFlashActive(
        lastStep.index,
        (now - lastStep.time) / 1000,
        getLiveChaseSpeed(liveChase, getGlobalSpeed())
      )
    }

    default:
      return false
  }
}
