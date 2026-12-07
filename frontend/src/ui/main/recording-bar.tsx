import { css } from '@linaria/core'
import { useState } from 'react'
import {
  Action,
  InputDevice,
  ProgrammableButton,
  ProgrammableButtonDownAction,
  Sequence,
} from '@vlight/types'

import {
  getInputControlDefinition,
  getInputControlDefinitions,
} from '@vlight/controls'

import { executeActions } from '../../api'
import { apiState } from '../../api/api-state'
import {
  applyFadeToActions,
  endRecording,
  getRecordingState,
  setRecordedActions,
  setRecordingFade,
  setRecordingPaused,
  startRecording,
  useRecordingState,
} from '../../api/recording'
import { ActionsEditor } from '../../pages/config/entities/editors/actions/actions-editor'
import { openEntityEditor } from '../../pages/config/entities/editors'
import { openInputMappingEditor } from '../../pages/config/input-devices/input-mapping-dialog'
import {
  addActionsToButtonMapping,
  describeInputMapping,
  getInputDeviceName,
} from '../../pages/config/input-devices/input-mapping-utils'
import {
  useApiState,
  useMasterDataMaps,
  useRawMasterData,
} from '../../hooks/api'
import {
  newButtonFactory,
  newSequenceFactory,
} from '../../pages/config/entities/new-entity-factories'
import { Button } from '../buttons/button'
import { Label } from '../forms/label'
import { Select, SelectEntry } from '../forms/select'
import { NumberInput } from '../forms/typed-input'
import {
  iconAdd,
  iconApply,
  iconClose,
  iconEdit,
  iconPause,
  iconRecord,
  iconSave,
} from '../icons'
import { Icon } from '../icons/icon'
import { okCancel } from '../overlays/buttons'
import { showDialogWithReturnValue } from '../overlays/dialog'
import {
  baseline,
  errorShade,
  primaryShade,
  textShade,
  warnShade,
} from '../styles'
import { cx } from '../../util/styles'

const bar = css`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${baseline(2)};
  padding: ${baseline(2)} ${baseline(4)};
  background: ${primaryShade(4)};
  border-top: 2px solid ${primaryShade(2)};

  & > * {
    margin-left: 0;
  }
`

const bar_recording = css`
  border-top-color: ${errorShade(0)};
`

const bar_paused = css`
  border-top-color: ${warnShade(0)};
`

const status = css`
  display: flex;
  align-items: center;
  gap: ${baseline(2)};
  flex: 1 1 auto;
  color: ${textShade(1)};
`

const fadeControl = css`
  display: flex;
  align-items: center;
  gap: ${baseline(1)};
  white-space: nowrap;
`

const fadeInput = css`
  width: ${baseline(16)};
`

const editContainer = css`
  width: 90vw;
  max-width: 1400px;
`

// Edit

const EditActionsForm = ({
  initialValue,
  onChange,
}: {
  initialValue: Action[]
  onChange: (actions: Action[]) => void
}) => {
  const [actions, setActions] = useState(initialValue)
  return (
    <div className={editContainer}>
      <ActionsEditor
        actions={actions}
        onChange={newActions => {
          setActions(newActions)
          onChange(newActions)
        }}
      />
    </div>
  )
}

async function editActions() {
  const initialValue = getRecordingState().actions
  const result = await showDialogWithReturnValue<Action[]>(
    onChange => (
      <EditActionsForm initialValue={initialValue} onChange={onChange} />
    ),
    okCancel,
    { title: 'Recorded Actions', initialValue }
  )
  if (result) setRecordedActions(result)
}

// Save

interface SaveTarget {
  /** `<entity>:<id>`, the ID is empty for new entities. */
  target: string
  /** The control of an input device. */
  control?: string
}

function parseSaveTarget(target: string) {
  const separatorIndex = target.indexOf(':')
  return {
    type: target.slice(0, separatorIndex) as
      | 'buttons'
      | 'sequences'
      | 'inputDevices',
    id: target.slice(separatorIndex + 1) || undefined,
  }
}

function getButtonControls(device: InputDevice) {
  return getInputControlDefinitions(device.type).filter(
    control => control.kind === 'button'
  )
}

/** The first unmapped button of the device, or the first button. */
function getDefaultControl(device: InputDevice) {
  const controls = getButtonControls(device)
  return (controls.find(control => !device.mappings[control.id]) ?? controls[0])
    ?.id
}

const SaveTargetForm = ({
  initialValue,
  onChange,
}: {
  initialValue: SaveTarget
  onChange: (value: SaveTarget) => void
}) => {
  const [value, setValue] = useState(initialValue)
  const { buttons, sequences, inputDevices } = useRawMasterData()
  const masterDataMaps = useMasterDataMaps()
  const liveMemories = useApiState('liveMemories')
  const liveChases = useApiState('liveChases')
  const liveMovements = useApiState('liveMovements')

  const change = (newValue: SaveTarget) => {
    setValue(newValue)
    onChange(newValue)
  }

  const sortByLabel = (a: SelectEntry<string>, b: SelectEntry<string>) =>
    a.label.localeCompare(b.label)

  const entries: SelectEntry<string>[] = [
    { value: 'buttons:', label: '(New Button)' },
    { value: 'sequences:', label: '(New Sequence)' },
    ...buttons
      .map(({ id, label }) => ({
        value: `buttons:${id}`,
        label: `Button: ${label || id}`,
      }))
      .sort(sortByLabel),
    ...sequences
      .map(({ id, name }) => ({
        value: `sequences:${id}`,
        label: `Sequence: ${name || id} (as new step)`,
      }))
      .sort(sortByLabel),
    ...inputDevices
      .filter(device => getButtonControls(device).length > 0)
      .map(device => ({
        value: `inputDevices:${device.id}`,
        label: `Input Device: ${getInputDeviceName(device)}`,
      }))
      .sort(sortByLabel),
  ]

  const { type, id } = parseSaveTarget(value.target)
  const device =
    type === 'inputDevices' ? inputDevices.find(it => it.id === id) : undefined

  return (
    <>
      <Label
        label="Save to"
        input={
          <Select
            entries={entries}
            value={value.target}
            onChange={target => {
              const { type: newType, id: newId } = parseSaveTarget(target)
              const newDevice =
                newType === 'inputDevices'
                  ? inputDevices.find(it => it.id === newId)
                  : undefined
              change({
                target,
                control: newDevice && getDefaultControl(newDevice),
              })
            }}
          />
        }
      />
      {device && (
        <Label
          label="Control"
          input={
            <Select
              entries={getButtonControls(device).map(control => {
                const mapping = device.mappings[control.id]
                return {
                  value: control.id,
                  label: mapping
                    ? `${control.label}: ${describeInputMapping(
                        mapping,
                        masterDataMaps,
                        { liveMemories, liveChases, liveMovements }
                      )}`
                    : control.label,
                }
              })}
              value={value.control}
              onChange={control => change({ ...value, control })}
            />
          }
          description="Mapped buttons are converted to actions, keeping their label and color."
        />
      )}
    </>
  )
}

async function selectSaveTarget(): Promise<SaveTarget | undefined> {
  const initialValue: SaveTarget = { target: 'buttons:' }
  return showDialogWithReturnValue<SaveTarget>(
    onChange => (
      <SaveTargetForm initialValue={initialValue} onChange={onChange} />
    ),
    okCancel,
    { title: 'Save Recorded Actions', initialValue }
  )
}

/**
 * Lets the user select a button, sequence, or input device control
 * to add the recorded actions to, and opens its editor.
 *
 * Returns whether the actions were saved.
 */
async function saveActions(actions: Action[]): Promise<boolean> {
  const result = await selectSaveTarget()
  if (!result) return false
  const target = parseSaveTarget(result.target)

  const { buttons, sequences, inputDevices } = apiState.rawMasterData!

  if (target.type === 'inputDevices') {
    const device = inputDevices.find(it => it.id === target.id)
    const control =
      device &&
      result.control !== undefined &&
      getInputControlDefinition(device.type, result.control)
    if (!device || !control) return false
    return openInputMappingEditor(
      device,
      control,
      addActionsToButtonMapping(
        device.mappings[control.id],
        actions as ProgrammableButtonDownAction[]
      )
    )
  }

  if (target.type === 'buttons') {
    const existing = buttons.find(it => it.id === target.id)
    const button: ProgrammableButton = existing ?? {
      id: '',
      ...newButtonFactory(),
      // only the recorded actions
      down: [],
    }
    return openEntityEditor('buttons', {
      ...button,
      down: [...button.down, ...(actions as ProgrammableButtonDownAction[])],
    })
  }

  const existing = sequences.find(it => it.id === target.id)
  const sequence: Sequence = existing
    ? {
        ...existing,
        steps: [...existing.steps, { delay: 0, actions }],
      }
    : {
        id: '',
        ...newSequenceFactory(),
        steps: [{ delay: 0, actions }],
      }
  return openEntityEditor('sequences', sequence)
}

// Bar

const cancel = () => endRecording()

const apply = () => {
  const { fade } = getRecordingState()
  const actions = endRecording()
  if (actions.length) executeActions(applyFadeToActions(actions, fade))
}

const save = async () => {
  const { actions, fade } = getRecordingState()
  if (!actions.length) return
  // the recording is kept if the user cancels
  if (await saveActions(applyFadeToActions(actions, fade))) endRecording()
}

/**
 * Input for the fade time used when applying/saving the recorded actions.
 */
function FadeControl({ fade }: { fade: number }) {
  return (
    <div
      className={fadeControl}
      title="Fade time in seconds for applying or saving the actions (for actions without their own fade time)"
    >
      Fade
      <NumberInput
        value={fade || undefined}
        onChange={value => setRecordingFade(value ?? 0)}
        min={0}
        step={0.1}
        placeholder="0"
        aria-label="Fade"
        className={fadeInput}
      />
      s
      <Button
        icon={iconAdd}
        onClick={() => setRecordingFade(Math.round((fade + 1) * 10) / 10)}
        title="Increase fade time by 1 second"
      />
      <Button
        icon={iconClose}
        onClick={() => setRecordingFade(0)}
        disabled={fade === 0}
        title="Reset fade time"
      />
    </div>
  )
}

/**
 * Bar at the bottom of the screen to control the action recording mode.
 */
export function RecordingBar() {
  const { active, paused, actions, fade } = useRecordingState()
  const count = actions.length
  const countLabel = `${count} action${count === 1 ? '' : 's'}`

  if (!active) {
    return (
      <div className={bar}>
        <div className={status}>
          Record control changes as actions instead of executing them.
        </div>
        <Button
          icon={iconRecord}
          iconColor={errorShade(0)}
          onClick={startRecording}
        >
          Record
        </Button>
      </div>
    )
  }

  return (
    <div className={cx(bar, paused ? bar_paused : bar_recording)}>
      <div className={status}>
        <Icon
          icon={paused ? iconPause : iconRecord}
          color={paused ? warnShade(0) : errorShade(0)}
        />
        {paused ? 'Paused' : 'Recording'} ({countLabel})
      </div>
      <FadeControl fade={fade} />
      <Button
        icon={paused ? iconRecord : iconPause}
        onClick={() => setRecordingPaused(!paused)}
        title={
          paused ? 'Continue recording' : 'Pause recording to make real changes'
        }
        active={paused}
      >
        {paused ? 'Continue' : 'Pause'}
      </Button>
      <Button
        icon={iconEdit}
        onClick={() => void editActions()}
        title="Edit the recorded actions"
      >
        Edit
      </Button>
      <Button
        icon={iconSave}
        onClick={() => void save()}
        disabled={count === 0}
        title="End recording and add the recorded actions to a button, sequence, or input device"
      >
        Save
      </Button>
      <Button
        icon={iconClose}
        onClick={cancel}
        title="End recording and discard the recorded actions"
      >
        Cancel
      </Button>
      <Button
        icon={iconApply}
        onClick={apply}
        disabled={count === 0}
        title="End recording and execute the recorded actions"
      >
        Apply
      </Button>
    </div>
  )
}
