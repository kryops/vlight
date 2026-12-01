import { InputDeviceType } from '@vlight/types'
import { inputDeviceTypes } from '@vlight/controls'

import { useFormState } from '../../../../hooks/form'
import { editorTitle } from '../../../../ui/css/editor-styles'
import {
  FormNumberInput,
  FormSelect,
  FormTextInput,
} from '../../../../ui/forms/form-input'
import { Label } from '../../../../ui/forms/label'
import { SelectEntry } from '../../../../ui/forms/select'
import { EntityEditorProps } from '../types'

const typeEntries: SelectEntry<InputDeviceType>[] = Object.entries(
  inputDeviceTypes
).map(([type, { name }]) => ({ value: type as InputDeviceType, label: name }))

/**
 * Dialog content to edit the general properties of an input device.
 *
 * The mappings are edited on the input device page.
 */
export function InputDeviceEditor({
  entry,
  onChange,
}: EntityEditorProps<'inputDevices'>) {
  const formState = useFormState(entry, { onChange })
  const typeDefinition = inputDeviceTypes[formState.values.type]
  const defaultPort = typeDefinition?.defaultPort

  return (
    <div>
      <h2 className={editorTitle}>{entry.id ? 'Edit' : 'Add'} Input Device</h2>
      <Label
        label="Name"
        input={<FormTextInput formState={formState} name="name" />}
      />
      <Label
        label="Type"
        input={
          <FormSelect formState={formState} name="type" entries={typeEntries} />
        }
      />
      <Label
        label="Port"
        input={
          <FormTextInput
            formState={formState}
            name="port"
            placeholder={defaultPort}
          />
        }
        description={`Part of the MIDI port name to connect to. Defaults to "${defaultPort}".`}
      />
      {typeDefinition?.defaultMidiChannel !== undefined && (
        <Label
          label="MIDI Channel"
          input={
            <FormNumberInput
              formState={formState}
              name="midiChannel"
              min={1}
              max={16}
              placeholder={String(typeDefinition.defaultMidiChannel)}
            />
          }
          description={`Channel for feedback (LEDs, motor faders). ${typeDefinition.midiChannelHint ?? ''}`}
        />
      )}
    </div>
  )
}
