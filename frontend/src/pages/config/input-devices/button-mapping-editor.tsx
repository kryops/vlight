import { css } from '@linaria/core'
import {
  InputButtonActionsMapping,
  InputButtonColor,
  InputFaderMapping,
  InputButtonTapSyncMapping,
  InputMapping,
  ProgrammableButtonMode,
  TapSyncTarget,
  TapSyncTargetType,
} from '@vlight/types'
import { ReactNode, useState } from 'react'

import { CheckboxLabel } from '../../../ui/forms/checkbox'
import { EntityReferenceSelect } from '../../../ui/forms/entity-reference-select'
import { Label } from '../../../ui/forms/label'
import { MultiToggleInput } from '../../../ui/forms/multi-toggle-input'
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
import { createAction } from '../entities/editors/actions/action-utils'

import { tapSyncTargetTypeNames, useLiveEntityIds } from './input-mapping-utils'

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

type ButtonMappingType =
  | 'none'
  | Exclude<InputMapping, InputFaderMapping>['type']

const buttonMappingTypeEntries: ToggleButtonGroupEntry<ButtonMappingType>[] = [
  { value: 'none', label: 'None' },
  { value: 'actions', label: 'Actions' },
  { value: 'button', label: 'Programmable button' },
  { value: 'tap-sync', label: 'Tap sync' },
]

const tapSyncTargetTypeEntries: SelectEntry<TapSyncTargetType>[] =
  Object.entries(tapSyncTargetTypeNames).map(([value, label]) => ({
    value: value as TapSyncTargetType,
    label,
  }))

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
    else if (type === 'actions') {
      // prepare an action to save a click
      onChange({ type, down: [createAction('action')], up: [], ...common })
    } else if (type === 'tap-sync') {
      onChange({ type, target: { type: 'global-speed' }, ...common })
    } else onChange({ type, id: '', ...common })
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
      {mapping?.type === 'tap-sync' && (
        <TapSyncMappingEditor mapping={mapping} onChange={onChange} />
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

function TapSyncMappingEditor({
  mapping,
  onChange,
}: {
  mapping: InputButtonTapSyncMapping
  onChange: (mapping: InputButtonTapSyncMapping) => void
}) {
  const { target } = mapping
  const liveEntities = useLiveEntityIds(target.type)

  const changeTarget = (newTarget: TapSyncTarget) =>
    onChange({ ...mapping, target: newTarget })

  const changeTargetType = (type: TapSyncTargetType) => {
    if (type === target.type) return
    changeTarget(type === 'global-speed' ? { type } : { type, ids: [] })
  }

  return (
    <>
      <Label
        label="Speed"
        input={
          <Select
            entries={tapSyncTargetTypeEntries}
            value={target.type}
            onChange={changeTargetType}
          />
        }
        description={
          target.type === 'global-speed'
            ? 'Tap repeatedly to set the speed.'
            : 'Tap repeatedly to set the speed. Entities synced to the global speed set the global speed instead.'
        }
      />
      {target.type !== 'global-speed' && (
        <MultiToggleInput
          value={target.ids}
          entries={liveEntities.allIds}
          onChange={ids => changeTarget({ ...target, ids })}
          getDisplayValue={liveEntities.getDisplayValue}
        />
      )}
    </>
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
