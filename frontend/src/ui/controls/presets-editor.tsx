import { css } from '@linaria/core'
import { ReactNode, useState } from 'react'

import { Button } from '../buttons/button'
import { Clickable } from '../components/clickable'
import { flexContainer } from '../css/flex'
import { iconDelete, iconAdd, iconConfig } from '../icons'
import { Icon } from '../icons/icon'
import { yesNo } from '../overlays/buttons'
import { showPromptDialog, showDialog } from '../overlays/dialog'
import { primaryShade, baseline } from '../styles'

const presetsContainer = css`
  display: flex;
  /* do not widen the surrounding widget/dialog, wrap the presets instead */
  box-sizing: border-box;
  width: 0;
  min-width: 100%;
  border: 1px solid ${primaryShade(1)};
  margin-top: ${baseline()};
`

const presetsInnerContainer = css`
  flex: 1 1 auto;
  /* fits a row of presets including title and delete buttons */
  max-height: ${baseline(44)};
  overflow-y: auto;
`

const presetContainer = css`
  border: 1px solid ${primaryShade(1)};
  display: inline-block;
  min-width: ${baseline(12)};
  margin: ${baseline()};
`

const presetColors = flexContainer

const presetColor = css`
  flex: 1 1 auto;
  height: ${baseline(8)};
`

const presetPreview = css`
  display: flex;
  justify-content: center;
  padding-top: ${baseline()};
`

const presetsTitle = css`
  padding: ${baseline()} ${baseline(2)} 0;
  font-size: 80%;
  opacity: 0.8;
`

const deleteIcon = css`
  margin: 0 auto;
`

const presetName = css`
  padding: ${baseline()};
  text-align: center;
  font-size: 80%;
`

const PresetContainer = ({
  name,
  preview,
  onRename,
  onApply,
  onDelete,
  editingPresets,
}: {
  name: string
  preview: ReactNode
  onRename: (newName: string) => void
  onApply: () => void
  onDelete: () => void
  editingPresets: boolean
}) => {
  const onClick = async () => {
    if (editingPresets) {
      const newName = await showPromptDialog({
        title: 'Rename Preset',
        label: 'Name',
        initialValue: name,
      })
      if (!newName) return
      onRename(newName)
    } else {
      onApply()
    }
  }

  const deletePreset = async (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    const result = await showDialog(`Really delete preset "${name}"?`, yesNo)
    if (result) {
      return onDelete()
    }
  }

  return (
    <Clickable onClick={onClick} aria-label={name} className={presetContainer}>
      {preview}
      <div className={presetName}>
        {name}
        {editingPresets && (
          <Icon
            title="Delete preset"
            size={4}
            icon={iconDelete}
            hoverable
            padding
            className={deleteIcon}
            onClick={deletePreset}
          />
        )}
      </div>
    </Clickable>
  )
}

export interface PresetsEditorProps<T> {
  presets: T[]
  getName: (preset: T) => string

  /** Displays the preset's preview as stripes with the given backgrounds. */
  getBackgrounds?: (preset: T) => string[]

  /** Renders a custom preview (instead of {@link getBackgrounds}). */
  renderPreview?: (preset: T) => ReactNode

  /** Optional title, also used as accessible label of the presets. */
  title?: string

  onApply: (preset: T) => void
  onSave: (newName: string) => void
  onRename: (preset: T, newName: string) => void
  onDelete: (preset: T) => void
}

/**
 * Displays presets and allows applying, saving, renaming and deleting them.
 */
export const PresetsEditor = <T extends any>({
  presets,
  getName,
  getBackgrounds,
  renderPreview,
  title,
  onApply,
  onSave,
  onRename,
  onDelete,
}: PresetsEditorProps<T>) => {
  const [editingPresets, setEditingPresets] = useState(false)

  const saveCurrentState = async () => {
    const name = await showPromptDialog({
      title: 'Save as Preset',
      label: 'Name',
    })
    if (name === undefined) return

    onSave(name)
  }

  const toggleEditingPresets = async () => {
    setEditingPresets(!editingPresets)
  }

  const getPreview = (preset: T): ReactNode => {
    if (renderPreview) {
      return <div className={presetPreview}>{renderPreview(preset)}</div>
    }
    return (
      <div className={presetColors}>
        {getBackgrounds?.(preset).map((background, index) => (
          <div key={index} className={presetColor} style={{ background }} />
        ))}
      </div>
    )
  }

  return (
    <div className={presetsContainer} role="group" aria-label={title}>
      <div className={presetsInnerContainer}>
        {title && <div className={presetsTitle}>{title}</div>}
        {presets.length === 0 && (
          <i style={{ lineHeight: 2.4 }}>&nbsp; No presets saved.</i>
        )}
        {presets.map((preset, index) => (
          <PresetContainer
            key={index}
            name={getName(preset)}
            preview={getPreview(preset)}
            onApply={() => onApply(preset)}
            onDelete={() => onDelete(preset)}
            onRename={newName => onRename(preset, newName)}
            editingPresets={editingPresets}
          />
        ))}
      </div>

      <div>
        <Button
          icon={iconAdd}
          title="Save current state as preset"
          transparent
          onClick={saveCurrentState}
        />
        <br />
        {presets.length > 0 && (
          <Button
            icon={iconConfig}
            title="Rename or delete presets"
            transparent
            active={editingPresets ? true : undefined}
            onClick={toggleEditingPresets}
          />
        )}
      </div>
    </div>
  )
}
