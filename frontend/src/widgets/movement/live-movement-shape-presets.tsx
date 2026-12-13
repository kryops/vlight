import { css } from '@linaria/core'
import {
  defaultLiveMovementCenter,
  getLiveMovementShape,
} from '@vlight/controls'
import {
  LiveMovement,
  LiveMovementShape,
  LiveMovementShapePreset,
} from '@vlight/types'

import { useMasterData } from '../../hooks/api'
import {
  editEntityWithCustomLogic,
  removeEntityWithCustomLogic,
} from '../../pages/config/entities/entity-ui-mapping'
import { PresetsEditor } from '../../ui/controls/presets-editor'
import { baselinePx } from '../../ui/styles'

import { LiveMovementPreview } from './live-movement-preview'

const previewSize = baselinePx * 12

const preview = css`
  margin: 0 auto;
`

const getName = (preset: LiveMovementShapePreset): string => preset.name
const onRename = (preset: LiveMovementShapePreset, newName: string): void =>
  editEntityWithCustomLogic('liveMovementShapePresets', {
    ...preset,
    name: newName,
  })
const onDelete = (preset: LiveMovementShapePreset): void =>
  removeEntityWithCustomLogic('liveMovementShapePresets', preset)

export interface LiveMovementShapePresetsProps {
  /** The current movement, whose shape is saved and used for the previews. */
  movement: LiveMovement

  onChange: (shape: Required<LiveMovementShape>) => void
}

/**
 * Displays the live movement shape presets and allows applying, saving,
 * editing and deleting them.
 *
 * The members, center and speed of the movement are not affected.
 */
export const LiveMovementShapePresets = ({
  movement,
  onChange,
}: LiveMovementShapePresetsProps) => {
  const masterData = useMasterData()

  return (
    <PresetsEditor
      title="Shape presets"
      presets={masterData.liveMovementShapePresets}
      getName={getName}
      renderPreview={preset => (
        <LiveMovementPreview
          movement={{
            ...movement,
            ...getLiveMovementShape(preset.shape),
            center: defaultLiveMovementCenter,
          }}
          size={previewSize}
          className={preview}
          small
        />
      )}
      onApply={preset => onChange(getLiveMovementShape(preset.shape))}
      onSave={name =>
        editEntityWithCustomLogic('liveMovementShapePresets', {
          id: '',
          name,
          shape: getLiveMovementShape(movement),
        })
      }
      onRename={onRename}
      onDelete={onDelete}
    />
  )
}
