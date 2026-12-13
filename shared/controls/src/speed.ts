import {
  GlobalSpeedSync,
  LiveChase,
  LiveMemory,
  LiveMovement,
} from '@vlight/types'
import { ensureBetween } from '@vlight/utils'

import { defaultLiveMemoryGradientSpeed } from './memories'

/** Default global speed (duration of a beat in seconds, i.e. 120 BPM). */
export const defaultGlobalSpeed = 0.5

/** Fastest global speed (duration of a beat in seconds). */
export const globalSpeedMax = 0.1

/** Slowest global speed (duration of a beat in seconds). */
export const globalSpeedMin = 4

/** Fastest live chase speed (duration between two steps in seconds, i.e. 25 fps). */
export const liveChaseMaxSpeed = 0.04

/** Slowest live chase speed (duration between two steps in seconds). */
export const liveChaseMinSpeed = 10

/** Quadratic scale of the live chase speed and fade faders. */
export const liveChaseFaderQuadraticScale = 1 / 4

/** Fastest live movement speed (duration of a cycle in seconds). */
export const liveMovementMaxSpeed = 0.5

/** Slowest live movement speed (duration of a cycle in seconds). */
export const liveMovementMinSpeed = 60

/** Quadratic scale of the live movement speed fader. */
export const liveMovementFaderQuadraticScale = 1 / 4

/** Fastest live memory gradient speed (duration of a cycle in seconds). */
export const liveMemoryGradientMaxSpeed = 0.25

/** Slowest live memory gradient speed (duration of a cycle in seconds). */
export const liveMemoryGradientMinSpeed = 200

/** Quadratic scale of the live memory gradient speed fader. */
export const liveMemoryGradientFaderQuadraticScale = 1 / 5

/** Quadratic scale of the global speed fader. */
export const globalSpeedFaderQuadraticScale = 1 / 3

/** Smallest exponent of the global speed factor (2^x). */
export const globalSpeedFactorMinExponent = -4

/** Largest exponent of the global speed factor (2^x). */
export const globalSpeedFactorMaxExponent = 7

/**
 * Returns the effective speed in seconds,
 * applying the global speed if the control is synced to it.
 */
export function getSyncedSpeed(
  localSpeed: number,
  sync: GlobalSpeedSync,
  globalSpeed: number
): number {
  if (!sync.globalSpeed) return localSpeed
  return globalSpeed * (sync.globalSpeedFactor ?? 1)
}

/** Clamps the given global speed factor to the supported powers of 2. */
export function ensureGlobalSpeedFactor(factor: number): number {
  return (
    2 **
    ensureBetween(
      Math.round(Math.log2(factor)),
      globalSpeedFactorMinExponent,
      globalSpeedFactorMaxExponent
    )
  )
}

/**
 * Returns the global speed factor that brings the effective speed
 * closest to the given local speed.
 */
export function getClosestGlobalSpeedFactor(
  localSpeed: number,
  globalSpeed: number
): number {
  return ensureGlobalSpeedFactor(localSpeed / globalSpeed)
}

/** Formats a global speed factor, e.g. `×2` or `×1/4`. */
export function formatGlobalSpeedFactor(factor: number): string {
  return factor >= 1 ? `×${factor}` : `×1/${Math.round(1 / factor)}`
}

/** Converts a global speed (duration of a beat in seconds) to BPM. */
export function getGlobalSpeedBpm(globalSpeed: number): number {
  return Math.round(60 / globalSpeed)
}

/** Returns the effective duration between two steps of a live chase in seconds. */
export function getLiveChaseSpeed(
  liveChase: LiveChase,
  globalSpeed: number
): number {
  return getSyncedSpeed(liveChase.speed, liveChase, globalSpeed)
}

/** Returns the fade time of a live chase as a fraction of its speed. */
export function getLiveChaseFadeRatio(liveChase: LiveChase): number {
  return (
    liveChase.fadeRatio ??
    (liveChase.speed ? (liveChase.fade ?? 0) / liveChase.speed : 0)
  )
}

/** Returns the effective fade time of a live chase in seconds. */
export function getLiveChaseFade(
  liveChase: LiveChase,
  globalSpeed: number
): number {
  if (!liveChase.fadeLockedToSpeed) return liveChase.fade ?? 0
  return (
    getLiveChaseFadeRatio(liveChase) * getLiveChaseSpeed(liveChase, globalSpeed)
  )
}

/** Returns the effective duration of a live movement's cycle in seconds. */
export function getLiveMovementSpeed(
  liveMovement: LiveMovement,
  globalSpeed: number
): number {
  return getSyncedSpeed(liveMovement.speed, liveMovement, globalSpeed)
}

/** Returns the effective duration of a live memory's gradient movement cycle in seconds. */
export function getLiveMemoryGradientSpeed(
  liveMemory: LiveMemory,
  globalSpeed: number
): number {
  return getSyncedSpeed(
    liveMemory.gradientSpeed ?? defaultLiveMemoryGradientSpeed,
    liveMemory,
    globalSpeed
  )
}

/** Maximum time in ms between taps before a tap is considered the start of a new speed. */
const tapResetMsThreshold = 5000

/**
 * Factor of going faster/slower than before to reset the last taps:
 * - when going faster, only the last tap is kept
 * - when going slower, no taps are kept
 */
const tapResetDifferenceThreshold = 2

/** Maximum number of subsequent taps to take into account for computation. */
const tapMaxCount = 3

/**
 * Registers a tap for tap sync.
 *
 * @param taps the times of the previous taps (in ms), as returned by the last call
 * @param now the time of the new tap (in ms)
 * @returns the times of the taps to pass to the next call,
 *   and the new speed in seconds (`undefined` if it cannot be computed yet)
 */
export function registerTap(
  taps: number[],
  now: number
): { taps: number[]; speed: number | undefined } {
  let newTaps = taps

  // reset after threshold has passed
  if (
    newTaps.length &&
    newTaps[newTaps.length - 1] < now - tapResetMsThreshold
  ) {
    newTaps = []
  }

  if (newTaps.length > 1) {
    const lastValue = newTaps[newTaps.length - 1]
    const lastDiff = lastValue - newTaps[newTaps.length - 2]
    const currentDiff = now - lastValue

    // when going faster => only keep last tap
    if (currentDiff < lastDiff / tapResetDifferenceThreshold) {
      newTaps = newTaps.slice(-1)
    }
    // when going slower => reset completely
    else if (currentDiff > lastDiff * tapResetDifferenceThreshold) {
      newTaps = []
    }
  }

  // count 3 taps max
  if (newTaps.length >= tapMaxCount) {
    newTaps = newTaps.slice(-1 * tapMaxCount + 1)
  }

  newTaps = [...newTaps, now]

  if (newTaps.length < 2) return { taps: newTaps, speed: undefined }
  const speed =
    (newTaps[newTaps.length - 1] - newTaps[0]) / 1000 / (newTaps.length - 1)
  return { taps: newTaps, speed: speed || undefined }
}

/** How long a beat/step is flashed on input devices (in seconds). */
export const speedFlashDuration = 0.1

/** Shortest time between two flashes (in seconds); faster speeds only flash every n-th beat/step. */
export const speedFlashMinInterval = 0.2

/** Returns after how many beats/steps of the given duration to flash (a power of 2). */
export function getSpeedFlashDivider(period: number): number {
  let divider = 1
  while (period * divider < speedFlashMinInterval) divider *= 2
  return divider
}

/**
 * Returns whether to flash for a step (or beat).
 *
 * @param step index of the current step
 * @param elapsed time since the current step in seconds
 * @param period duration of a step in seconds
 */
export function isStepFlashActive(
  step: number,
  elapsed: number,
  period: number
): boolean {
  if (period <= 0 || elapsed < 0 || elapsed >= speedFlashDuration) return false
  return step % getSpeedFlashDivider(period) === 0
}

/**
 * Returns whether to flash for a beat.
 *
 * @param elapsed time since a beat in seconds
 * @param period duration of a beat in seconds
 */
export function isBeatFlashActive(elapsed: number, period: number): boolean {
  if (period <= 0) return false
  const beat = Math.floor(elapsed / period)
  return isStepFlashActive(beat, Math.max(0, elapsed - beat * period), period)
}

/**
 * Returns by how much to shift the steps of a chase (in seconds)
 * so that a step falls on the current time, e.g. the last tap of tap sync.
 *
 * Shifts by at most half a beat (or step, if shorter), so that e.g.
 * a chase stepping every 4 beats keeps its steps on every 4th beat.
 *
 * @param elapsed time since the last step in seconds
 * @param period duration of a step in seconds
 * @param beat duration of a beat in seconds, if synced to the global speed
 * @returns a positive value to delay, a negative value to bring forward the steps
 */
export function getStepAlignmentShift(
  elapsed: number,
  period: number,
  beat = period
): number {
  const grid = Math.min(period, beat)
  if (grid <= 0) return 0
  const shift = elapsed % grid
  return shift > grid / 2 ? shift - grid : shift
}
