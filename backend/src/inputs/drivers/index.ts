import { InputDeviceType } from '@vlight/types'

import { launchpadMiniMk3Driver } from './launchpad-mini-mk3'
import { launchpadMk2Driver } from './launchpad-mk2'
import { InputDriver } from './types'
import { xTouchCompactDriver } from './x-touch-compact'

/** The drivers of all supported input device types. */
export const inputDrivers: { [type in InputDeviceType]: InputDriver } = {
  'x-touch-compact': xTouchCompactDriver,
  'launchpad-mini-mk3': launchpadMiniMk3Driver,
  'launchpad-mk2': launchpadMk2Driver,
}
