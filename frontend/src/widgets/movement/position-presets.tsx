import { css } from '@linaria/core'
import { LiveMovementPosition, PositionPreset } from '@vlight/types'

import { useMasterData } from '../../hooks/api'
import {
  editEntityWithCustomLogic,
  removeEntityWithCustomLogic,
} from '../../pages/config/entities/entity-ui-mapping'
import { PresetsEditor } from '../../ui/controls/presets-editor'
import {
  backgroundColor,
  baselinePx,
  iconShade,
  primaryShade,
} from '../../ui/styles'

const previewSize = baselinePx * 12

const preview = css`
  display: block;
  margin: 0 auto;
  border: 1px solid ${iconShade(2)};
  background: ${backgroundColor};
`

const getName = (preset: PositionPreset): string => preset.name
const onRename = (preset: PositionPreset, newName: string): void =>
  editEntityWithCustomLogic('positionPresets', {
    ...preset,
    name: newName,
  })
const onDelete = (preset: PositionPreset): void =>
  removeEntityWithCustomLogic('positionPresets', preset)

// tilt is drawn from bottom to top, like in the position picker
const renderPreview = ({ position: { pan, tilt } }: PositionPreset) => (
  <svg
    className={preview}
    width={previewSize}
    height={previewSize}
    viewBox="-20 -20 295 295"
  >
    <circle cx={pan} cy={255 - tilt} r={20} fill={primaryShade(0)} />
  </svg>
)

export interface PositionPresetsProps {
  /** The current position to save in a preset. */
  position: LiveMovementPosition

  onChange: (position: LiveMovementPosition) => void
}

/**
 * Displays the pan/tilt position presets and allows applying, saving,
 * editing and deleting them.
 */
export const PositionPresets = ({
  position,
  onChange,
}: PositionPresetsProps) => {
  const masterData = useMasterData()

  return (
    <PresetsEditor
      title="Position presets"
      presets={masterData.positionPresets}
      getName={getName}
      renderPreview={renderPreview}
      onApply={preset => onChange({ ...preset.position })}
      onSave={name =>
        editEntityWithCustomLogic('positionPresets', {
          id: '',
          name,
          position: { pan: position.pan, tilt: position.tilt },
        })
      }
      onRename={onRename}
      onDelete={onDelete}
    />
  )
}
