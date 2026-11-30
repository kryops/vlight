import { ChaseColor, LiveChase } from '@vlight/types'
import { getLiveChaseFadeRatio } from '@vlight/controls'
import { highestRandomValue, lowestRandomValue } from '@vlight/utils'

import { getFixtureStateColor } from '../../util/fixtures'
import { SyncedSpeedChange } from '../speed/synced-speed-fader'

/**
 * Maps a chase color to a CSS color string or gradient
 * (containing the min-max range for random values).
 */
export function getChasePreviewColor(color: ChaseColor): string {
  const high =
    getFixtureStateColor({
      on: true,
      channels: Object.fromEntries(
        Object.entries(color.channels).map(([mapping, value]) => [
          mapping,
          value ? highestRandomValue(value) : mapping === 'm' ? 255 : 0,
        ])
      ),
    }) ?? 'black'
  const low =
    getFixtureStateColor({
      on: true,
      channels: Object.fromEntries(
        Object.entries(color.channels).map(([mapping, value]) => [
          mapping,
          value ? lowestRandomValue(value) : mapping === 'm' ? 255 : 0,
        ])
      ),
    }) ?? 'black'

  if (high === low) return high
  return `linear-gradient(to top in srgb-linear, ${low}, ${high})`
}

/**
 * Returns the state changes to apply when changing the speed of a live chase.
 *
 * If the fade time is locked to the speed, its ratio is persisted
 * (older states only contain the absolute fade time).
 */
export function getLiveChaseSpeedChange(
  state: LiveChase,
  change: SyncedSpeedChange
): Partial<LiveChase> {
  if (state.fadeLockedToSpeed && state.fadeRatio === undefined) {
    return { ...change, fadeRatio: getLiveChaseFadeRatio(state) }
  }
  return change
}
