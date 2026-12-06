import { InputDeviceType } from '@vlight/types'

import { InputControlDefinition, InputDeviceTypeDefinition } from './types'
import { launchpadMiniMk3 } from './launchpad-mini-mk3'
import { launchpadMk2 } from './launchpad-mk2'
import { xTouchCompact } from './x-touch-compact'

export * from './types'
export { faderTargetSupportsCoupleOn } from './fader-targets'

/**
 * Definitions of all supported input device types.
 *
 * To add a new type, add it to `InputDeviceType`, define it in a separate file
 * in this folder, and register it here (and add a driver in the backend).
 */
export const inputDeviceTypes: {
  [type in InputDeviceType]: InputDeviceTypeDefinition
} = {
  'x-touch-compact': xTouchCompact,
  'launchpad-mini-mk3': launchpadMiniMk3,
  'launchpad-mk2': launchpadMk2,
}

const controlDefinitionCache = new Map<
  InputDeviceType,
  Map<string, InputControlDefinition>
>()

function getControlMap(
  type: InputDeviceType
): Map<string, InputControlDefinition> {
  let map = controlDefinitionCache.get(type)
  if (!map) {
    map = new Map()
    for (const section of inputDeviceTypes[type]?.layout ?? []) {
      for (const row of section.rows) {
        for (const control of row) {
          if (control) map.set(control.id, control)
        }
      }
    }
    controlDefinitionCache.set(type, map)
  }
  return map
}

/** Returns all controls of the given input device type. */
export function getInputControlDefinitions(
  type: InputDeviceType
): InputControlDefinition[] {
  return [...getControlMap(type).values()]
}

/** Returns a single control of the given input device type. */
export function getInputControlDefinition(
  type: InputDeviceType,
  controlId: string
): InputControlDefinition | undefined {
  return getControlMap(type).get(controlId)
}
