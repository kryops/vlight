import { FaderTarget } from '@vlight/types'

/**
 * Returns whether the `on` state of the target's entities can be coupled
 * to the fader value (see `InputFaderMapping.coupleOn`).
 *
 * Only intensity values of entities that can be turned on and off are supported.
 */
export function faderTargetSupportsCoupleOn(target: FaderTarget): boolean {
  switch (target.type) {
    case 'fixture':
    case 'fixture-group':
    case 'memory':
      return true
    case 'live-memory':
    case 'live-chase':
      return target.property === 'value'
    default:
      return false
  }
}
