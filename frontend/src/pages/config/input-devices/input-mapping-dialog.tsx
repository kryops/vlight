import { Dictionary, InputDevice, InputMapping } from '@vlight/types'
import { InputControlDefinition } from '@vlight/controls'

import { editEntity } from '../../../api'
import { apiState } from '../../../api/api-state'
import { okCancel } from '../../../ui/overlays/buttons'
import { showDialog } from '../../../ui/overlays/dialog'

import { InputMappingEditor } from './input-mapping-editor'

/**
 * Saves the device with the given mappings changed (`undefined` removes them).
 *
 * Applies the changes to the current state of the device,
 * as it may have changed in the meantime.
 */
export function saveInputMappings(
  device: InputDevice,
  changes: Dictionary<InputMapping | undefined>
) {
  const currentDevice =
    apiState.rawMasterData?.inputDevices.find(it => it.id === device.id) ??
    device
  const mappings = { ...currentDevice.mappings }
  for (const [controlId, mapping] of Object.entries(changes)) {
    if (mapping) mappings[controlId] = mapping
    else delete mappings[controlId]
  }
  editEntity('inputDevices', { ...currentDevice, mappings })
}

/**
 * Opens a dialog to edit the mapping of a single control,
 * and saves the device when confirmed.
 *
 * Returns whether the mapping was saved.
 */
export async function openInputMappingEditor(
  device: InputDevice,
  control: InputControlDefinition,
  initialMapping: InputMapping | undefined = device.mappings[control.id]
): Promise<boolean> {
  let newMapping: InputMapping | undefined = initialMapping
  const result = await showDialog(
    <InputMappingEditor
      control={control}
      mapping={newMapping}
      onChange={mapping => {
        newMapping = mapping
      }}
    />,
    okCancel,
    { showCloseButton: true }
  )
  if (!result) return false
  saveInputMappings(device, { [control.id]: newMapping })
  return true
}
