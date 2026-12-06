import { css } from '@linaria/core'
import {
  InputButtonActionsMapping,
  InputButtonColor,
  InputFaderMapping,
  InputMapping,
  ProgrammableButtonMode,
} from '@vlight/types'
import { ReactNode, useState } from 'react'

import { CheckboxLabel } from '../../../ui/forms/checkbox'
import { EntityReferenceSelect } from '../../../ui/forms/entity-reference-select'
import { Label } from '../../../ui/forms/label'
import { Select, SelectEntry } from '../../../ui/forms/select'
import {
  ToggleButtonGroup,
  ToggleButtonGroupEntry,
} from '../../../ui/forms/toggle-button-group'
import { iconRevert } from '../../../ui/icons'
import { Icon } from '../../../ui/icons/icon'
import { baseline, textShade } from '../../../ui/styles'
import { ColorPicker } from '../../../ui/controls/colorpicker'
import { colorToCss } from '../../../ui/controls/colorpicker/util'
import { okCancel } from '../../../ui/overlays/buttons'
import { showDialogWithReturnValue } from '../../../ui/overlays/dialog'
import { ActionsEditor } from '../entities/editors/actions/actions-editor'

const sectionHeader = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${baseline(4)};
  margin-top: ${baseline(6)};

  & > h3 {
    margin: 0;
  }
`

const description = css`
  font-size: 0.85rem;
  opacity: 0.8;
  margin: ${baseline(2)} 0;
`

const clickable = css`
  cursor: pointer;
`

const colorRow = css`
  display: flex;
  align-items: center;
  gap: ${baseline(3)};
  margin: ${baseline(2)} 0;
`

const colorSwatch = css`
  width: ${baseline(16)};
  height: ${baseline(6)};
  border: 1px solid ${textShade(2)};
  cursor: pointer;
`

const modeEntries: SelectEntry<ProgrammableButtonMode | undefined>[] = [
  { value: undefined, label: 'Flash: Active while pressed' },
  { value: 'toggle', label: 'Toggle: Press again to deactivate' },
]

type ButtonMappingType = 'none' | InputButtonActionsMapping['type'] | 'button'

const buttonMappingTypeEntries: ToggleButtonGroupEntry<ButtonMappingType>[] = [
  { value: 'none', label: 'None' },
  { value: 'actions', label: 'Actions' },
  { value: 'button', label: 'Programmable button' },
]

/**
 * Editor for the mapping of a button: actions or a programmable button.
 */
export function ButtonMappingEditor({
  mapping,
  onChange,
  rgb,
  labelInput,
}: {
  mapping: Exclude<InputMapping, InputFaderMapping> | undefined
  onChange: (mapping: InputMapping | undefined) => void
  rgb: boolean
  /** Input for the mapping's label, displayed below the type selection. */
  labelInput: ReactNode
}) {
  const changeType = (type: ButtonMappingType) => {
    if (type === (mapping?.type ?? 'none')) return
    // keep the label and color when switching between mapping types
    const common = {
      ...(mapping?.label && { label: mapping.label }),
      ...(mapping?.color && { color: mapping.color }),
    }
    if (type === 'none') onChange(undefined)
    else if (type === 'actions') onChange({ type, down: [], up: [], ...common })
    else onChange({ type, id: '', ...common })
  }

  return (
    <>
      <Label
        label="Mapping"
        input={
          <ToggleButtonGroup
            entries={buttonMappingTypeEntries}
            value={mapping?.type ?? 'none'}
            onChange={changeType}
          />
        }
      />
      {labelInput}
      {mapping?.type === 'button' && (
        <Label
          label="Button"
          input={
            <EntityReferenceSelect
              entity="buttons"
              value={mapping.id || undefined}
              onChange={id => onChange({ ...mapping, id: id ?? '' })}
              addUndefinedOption
            />
          }
          description="Presses and releases the button like in the UI."
        />
      )}
      {mapping && rgb && (
        <ButtonColorEditor
          color={mapping.color}
          onChange={color => onChange({ ...mapping, color })}
        />
      )}
      {mapping?.type === 'actions' && (
        <ActionsMappingEditor mapping={mapping} onChange={onChange} />
      )}
    </>
  )
}

const defaultButtonColor: InputButtonColor = { r: 0, g: 0, b: 255 }

function ColorPickerDialogContent({
  initialValue,
  onChange,
}: {
  initialValue: InputButtonColor
  onChange: (color: InputButtonColor) => void
}) {
  const [color, setColor] = useState(initialValue)
  return (
    <ColorPicker
      {...color}
      onChange={({ r, g, b }) => {
        setColor({ r, g, b })
        onChange({ r, g, b })
      }}
      setDefaultHeight
    />
  )
}

function ButtonColorEditor({
  color,
  onChange,
}: {
  color: InputButtonColor | undefined
  onChange: (color: InputButtonColor | undefined) => void
}) {
  const openColorPicker = async (initialValue: InputButtonColor) => {
    const result = await showDialogWithReturnValue<InputButtonColor>(
      onColorChange => (
        <ColorPickerDialogContent
          initialValue={initialValue}
          onChange={onColorChange}
        />
      ),
      okCancel,
      { title: 'Color', initialValue }
    )
    if (result) onChange(result)
  }

  return (
    <div className={colorRow}>
      <CheckboxLabel
        className={clickable}
        value={!!color}
        onChange={enabled => onChange(enabled ? defaultButtonColor : undefined)}
        title="Color of the button: dimmed while inactive, full brightness while active. Defaults to white."
      >
        Color
      </CheckboxLabel>
      {color && (
        <button
          type="button"
          className={colorSwatch}
          style={{ background: colorToCss(color) }}
          onClick={() => void openColorPicker(color)}
          aria-label="Change color"
          title="Change color"
          data-color={colorToCss(color)}
        />
      )}
    </div>
  )
}

function ActionsMappingEditor({
  mapping,
  onChange,
}: {
  mapping: InputButtonActionsMapping
  onChange: (mapping: InputButtonActionsMapping) => void
}) {
  const toggleMode = mapping.mode === 'toggle'
  const releaseName = toggleMode ? 'second press' : 'release'

  const allReverted =
    mapping.down.length > 0 && mapping.down.every(action => action.revert)

  const toggleRevertAll = () =>
    onChange({
      ...mapping,
      down: mapping.down.map(action => ({ ...action, revert: !allReverted })),
    })

  return (
    <>
      <Label
        label="Mode"
        input={
          <Select
            entries={modeEntries}
            value={mapping.mode}
            onChange={mode => onChange({ ...mapping, mode })}
          />
        }
      />

      <div className={sectionHeader}>
        <h3>Press</h3>
        <CheckboxLabel
          className={clickable}
          value={allReverted}
          onChange={toggleRevertAll}
          title={`Reverts the changes of all actions on ${releaseName}`}
        >
          <Icon icon={iconRevert} inline shade={1} /> Revert all on{' '}
          {releaseName}
        </CheckboxLabel>
      </div>
      <ActionsEditor
        actions={mapping.down}
        onChange={down => onChange({ ...mapping, down })}
        revertable
        revertLabel={`Revert on ${releaseName}`}
      />

      <div className={sectionHeader}>
        <h3>Release</h3>
      </div>
      <div className={description}>
        Executed when the button is released, after reverting the changes of the
        press actions.
      </div>
      <ActionsEditor
        actions={mapping.up}
        onChange={up => onChange({ ...mapping, up })}
      />
    </>
  )
}
