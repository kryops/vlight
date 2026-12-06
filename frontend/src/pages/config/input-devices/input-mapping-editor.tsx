import { css } from '@linaria/core'
import { InputMapping } from '@vlight/types'
import { InputControlDefinition } from '@vlight/controls'
import { useState } from 'react'

import { editorTitle } from '../../../ui/css/editor-styles'
import { Label } from '../../../ui/forms/label'
import { TextInput } from '../../../ui/forms/typed-input'

import { ButtonMappingEditor } from './button-mapping-editor'
import { FaderMappingEditor } from './fader-mapping-editor'

const container = css`
  width: 90vw;
  max-width: 1400px;
`

export interface InputMappingEditorProps {
  control: InputControlDefinition
  mapping: InputMapping | undefined
  onChange: (mapping: InputMapping | undefined) => void
}

/**
 * Dialog content to edit the mapping of a single control of an input device.
 */
export function InputMappingEditor({
  control,
  mapping: initialMapping,
  onChange,
}: InputMappingEditorProps) {
  const [mapping, setMapping] = useState(initialMapping)

  const change = (newMapping: InputMapping | undefined) => {
    setMapping(newMapping)
    onChange(newMapping)
  }

  const labelInput = mapping && (
    <Label
      label="Label"
      input={
        <TextInput
          value={mapping.label}
          onChange={label => change({ ...mapping, label })}
        />
      }
      description="Displayed instead of the description of the mapping."
    />
  )

  return (
    <div className={container}>
      <h2 className={editorTitle}>{control.label}</h2>
      {control.kind === 'button' ? (
        <ButtonMappingEditor
          mapping={mapping?.type === 'fader' ? undefined : mapping}
          onChange={change}
          rgb={control.led === 'rgb'}
          labelInput={labelInput}
        />
      ) : (
        <FaderMappingEditor
          mapping={mapping?.type === 'fader' ? mapping : undefined}
          onChange={change}
          encoder={control.kind === 'encoder'}
          labelInput={labelInput}
        />
      )}
    </div>
  )
}
