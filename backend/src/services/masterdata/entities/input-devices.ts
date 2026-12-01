import { InputDevice } from '@vlight/types'

import { registerMasterDataEntity } from '../registry'

/**
 * Ensures that the mappings exist.
 */
function migrateInputDevices(devices: InputDevice[]): InputDevice[] {
  return devices.map(device => ({
    ...device,
    mappings: device.mappings ?? {},
  }))
}

export function init(): void {
  registerMasterDataEntity('inputDevices', {
    migration: migrateInputDevices,
  })
}
