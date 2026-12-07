import { css } from '@linaria/core'
import { InputMapping } from '@vlight/types'
import {
  getInputControlDefinition,
  InputControlDefinition,
  inputDeviceTypes,
} from '@vlight/controls'
import { useEffect, useEffectEvent, useState } from 'react'
import { useParams } from 'react-router'

import { apiState, apiStateEmitter } from '../../../api/api-state'
import {
  useApiState,
  useMasterDataMaps,
  useRawMasterData,
} from '../../../hooks/api'
import { BackArrow } from '../../../ui/components/back-arrow'
import { BackLink } from '../../../ui/components/back-link'
import { Header } from '../../../ui/containers/header'
import { Icon } from '../../../ui/icons/icon'
import {
  iconCheckbox,
  iconCheckbox_checked,
  iconClose,
  iconCopy,
  iconDelete,
  iconEdit,
  iconLearn,
  iconPaste,
} from '../../../ui/icons'
import { yesNo } from '../../../ui/overlays/buttons'
import { showDialog } from '../../../ui/overlays/dialog'
import {
  baseline,
  errorShade,
  primaryShade,
  successShade,
  textShade,
} from '../../../ui/styles'
import { cx } from '../../../util/styles'
import { colorToCss } from '../../../ui/controls/colorpicker/util'
import { openEntityEditor } from '../entities/editors'
import { entitiesPageRoute } from '../../routes'

import {
  openInputMappingEditor,
  saveInputMappings,
} from './input-mapping-dialog'
import {
  adaptMappingToControl,
  describeInputMapping,
  getInputDeviceName,
  isMappingCompatible,
} from './input-mapping-utils'

const statusBar = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${baseline(4)};
  margin-bottom: ${baseline(4)};
`

const statusDot = css`
  display: inline-block;
  width: ${baseline(3)};
  height: ${baseline(3)};
  border-radius: 50%;
  margin-right: ${baseline(2)};
  background: ${errorShade(0)};
`

const statusDotConnected = css`
  background: ${successShade(0)};
`

const toolbarButton = css`
  display: inline-flex;
  align-items: center;
  gap: ${baseline()};
  padding: ${baseline(1)} ${baseline(3)};
  border: 1px solid ${textShade(2)};
  background: transparent;
  color: inherit;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`

const toolbarButtonActive = css`
  background: ${primaryShade(1)};
  border-color: ${primaryShade(0)};
`

const hint = css`
  font-size: 0.85rem;
  opacity: 0.8;
`

const sectionContainer = css`
  display: flex;
  flex-wrap: wrap;
  gap: ${baseline(6)};
  align-items: flex-start;
`

const section = css`
  display: grid;
  gap: ${baseline(1)};
  max-width: 100%;
  overflow-x: auto;
`

const cell = css`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: ${baseline(20)};
  min-height: ${baseline(12)};
  padding: ${baseline(1)};
  border: 1px solid ${textShade(2)};
  background: transparent;
  color: inherit;
  text-align: left;
  font-size: 0.7rem;
  cursor: pointer;
  overflow: hidden;

  &:hover {
    background: ${primaryShade(3)};
  }
`

const faderCell = css`
  min-height: ${baseline(32)};
`

const encoderCell = css`
  border-radius: ${baseline(4)};
`

const mappedCell = css`
  background: ${primaryShade(2)};
`

const selectedCell = css`
  outline: 2px solid ${primaryShade(0)};
  outline-offset: -2px;
`

const usedCell = css`
  @keyframes input-control-used {
    from {
      box-shadow: 0 0 0 2px ${successShade(0)};
    }
    to {
      box-shadow: 0 0 0 2px transparent;
    }
  }

  animation: input-control-used 1s ease-out;
`

const cellLabel = css`
  font-weight: bold;
  opacity: 0.7;
`

const cellMapping = css`
  overflow-wrap: anywhere;
`

const colorSwatch = css`
  height: ${baseline(1.5)};
  margin-top: ${baseline(1)};
  border-radius: ${baseline(0.5)};
`

/**
 * Time in ms after which another use of the same fader or encoder
 * is no longer considered part of the same movement.
 */
const continuousUseThreshold = 1000

function ControlCell({
  control,
  mapping,
  used,
  selected,
  onClick,
}: {
  control: InputControlDefinition
  mapping: InputMapping | undefined
  used: boolean
  /** Whether the control is selected; `undefined` outside of select mode. */
  selected: boolean | undefined
  onClick: () => void
}) {
  const masterDataMaps = useMasterDataMaps()
  const liveMemories = useApiState('liveMemories')
  const liveChases = useApiState('liveChases')
  const liveMovements = useApiState('liveMovements')

  const description = mapping
    ? describeInputMapping(mapping, masterDataMaps, {
        liveMemories,
        liveChases,
        liveMovements,
      })
    : undefined
  const color =
    control.led === 'rgb' && mapping?.type !== 'fader'
      ? mapping?.color
      : undefined

  return (
    <button
      type="button"
      className={cx(
        cell,
        control.kind === 'fader' && faderCell,
        control.kind === 'encoder' && encoderCell,
        mapping && mappedCell,
        selected && selectedCell,
        used && usedCell
      )}
      onClick={onClick}
      aria-pressed={selected}
      title={description ? `${control.label}: ${description}` : control.label}
      aria-label={control.label}
      data-control={control.id}
    >
      <span className={cellLabel}>{control.label}</span>
      {description && <span className={cellMapping}>{description}</span>}
      {color && (
        <span
          className={colorSwatch}
          style={{ background: colorToCss(color) }}
          data-color={colorToCss(color)}
        />
      )}
    </button>
  )
}

/**
 * Page to configure an input device and the mappings of its controls.
 *
 * Displays the device's controls roughly like on the device itself.
 * In learn mode, using a control on the device opens its mapping.
 */
const InputDevicePage = () => {
  const { id } = useParams<{ id: string }>()
  const device = useRawMasterData().inputDevices.find(it => it.id === id)
  const status = useApiState('inputDevices')[id ?? '']
  const [learn, setLearn] = useState(false)
  const [selection, setSelection] = useState<Set<string> | null>(null)
  const [clipboard, setClipboard] = useState<{
    label: string
    mapping: InputMapping
  } | null>(null)

  const lastControl = status?.lastControl
  const lastControlCount = status?.lastControlCount

  const selecting = selection !== null

  const toggleSelected = (controlId: string) =>
    setSelection(current => {
      const newSelection = new Set(current)
      if (newSelection.has(controlId)) newSelection.delete(controlId)
      else newSelection.add(controlId)
      return newSelection
    })

  const onControlUsed = useEffectEvent((controlId: string) => {
    if (!device) return
    const control = getInputControlDefinition(device.type, controlId)
    if (!control) return
    if (selecting) {
      toggleSelected(controlId)
      return
    }
    setLearn(false)
    void openInputMappingEditor(device, control)
  })

  // learn/select mode: wait for the next use of a control on the device
  useEffect(() => {
    if ((!learn && !selecting) || !id || !device) return
    let lastCount = apiState.inputDevices[id]?.lastControlCount
    let lastControlId: string | undefined
    let lastTime = 0
    return apiStateEmitter.on('inputDevices', () => {
      const current = apiState.inputDevices[id]
      if (!current?.lastControl || current.lastControlCount === lastCount) {
        return
      }
      lastCount = current.lastControlCount
      const now = Date.now()
      // faders and encoders report their use repeatedly while being moved
      const continuousUse =
        current.lastControl === lastControlId &&
        now - lastTime < continuousUseThreshold &&
        getInputControlDefinition(device.type, current.lastControl)?.kind !==
          'button'
      lastControlId = current.lastControl
      lastTime = now
      if (!continuousUse) onControlUsed(current.lastControl)
    })
  }, [learn, selecting, id, device])

  if (!device) return null

  const typeDefinition = inputDeviceTypes[device.type]

  const selectedControls = [...(selection ?? [])]
    .map(controlId => getInputControlDefinition(device.type, controlId))
    .filter(control => control !== undefined)
  const selectedMappings = selectedControls.filter(
    control => device.mappings[control.id]
  )
  const pasteTargets = clipboard
    ? selectedControls.filter(control =>
        isMappingCompatible(clipboard.mapping, control)
      )
    : []

  const copy = () => {
    const [control] = selectedMappings
    setClipboard({ label: control.label, mapping: device.mappings[control.id] })
  }

  const paste = () => {
    if (!clipboard) return
    saveInputMappings(
      device,
      Object.fromEntries(
        pasteTargets.map(control => [
          control.id,
          adaptMappingToControl(clipboard.mapping, control),
        ])
      )
    )
    setSelection(new Set())
  }

  const remove = async () => {
    const count = selectedMappings.length
    const confirmed = await showDialog(
      `Remove ${count} mapping${count === 1 ? '' : 's'}?`,
      yesNo
    )
    if (!confirmed) return
    saveInputMappings(
      device,
      Object.fromEntries(
        selectedMappings.map(control => [control.id, undefined])
      )
    )
    setSelection(new Set())
  }

  return (
    <div>
      <Header
        rightContent={
          <Icon
            title="Edit"
            icon={iconEdit}
            size={8}
            hoverable
            inline
            onClick={() => openEntityEditor('inputDevices', device)}
          />
        }
      >
        <BackArrow to={entitiesPageRoute('inputDevices')} />
        <BackLink>{getInputDeviceName(device)}</BackLink>
      </Header>

      <div className={statusBar}>
        <span>
          <span
            className={cx(statusDot, status?.connected && statusDotConnected)}
          />
          {status?.connected ? 'Connected' : 'Not connected'}
        </span>
        <span className={hint}>{typeDefinition?.name ?? device.type}</span>
        <button
          type="button"
          className={cx(toolbarButton, learn && toolbarButtonActive)}
          onClick={() => {
            setLearn(!learn)
            setSelection(null)
          }}
          aria-pressed={learn}
        >
          <Icon icon={iconLearn} inline /> Learn
        </button>
        <button
          type="button"
          className={cx(toolbarButton, selection && toolbarButtonActive)}
          onClick={() => {
            setSelection(selection ? null : new Set())
            setLearn(false)
          }}
          aria-pressed={!!selection}
        >
          <Icon icon={selection ? iconCheckbox_checked : iconCheckbox} inline />{' '}
          Select
        </button>
        {learn && (
          <span className={hint}>
            Use a control on the device to edit its mapping.
          </span>
        )}
      </div>

      {selection && (
        <div className={statusBar}>
          <span className={hint}>{selection.size} selected</span>
          <button
            type="button"
            className={toolbarButton}
            onClick={copy}
            disabled={selectedMappings.length !== 1}
            title="Copy the mapping of the selected control"
          >
            <Icon icon={iconCopy} inline /> Copy
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={paste}
            disabled={!pasteTargets.length}
            title={
              clipboard
                ? `Paste the mapping of ${clipboard.label} to the selected controls`
                : 'Copy a mapping first'
            }
          >
            <Icon icon={iconPaste} inline /> Paste
            {pasteTargets.length > 0 && ` (${pasteTargets.length})`}
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={remove}
            disabled={!selectedMappings.length}
          >
            <Icon icon={iconDelete} inline /> Remove
            {selectedMappings.length > 0 && ` (${selectedMappings.length})`}
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => setSelection(new Set())}
            disabled={!selection.size}
          >
            <Icon icon={iconClose} inline /> Clear selection
          </button>
          <span className={hint}>
            {clipboard
              ? `Copied: ${clipboard.label}`
              : 'Click controls or use them on the device to select them.'}
          </span>
        </div>
      )}

      <div className={sectionContainer}>
        {typeDefinition?.layout.map((layoutSection, sectionIndex) => {
          const columns = Math.max(...layoutSection.rows.map(row => row.length))
          return (
            <div
              key={sectionIndex}
              className={section}
              style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}
            >
              {layoutSection.rows.flatMap((row, rowIndex) =>
                row.map((control, columnIndex) =>
                  control ? (
                    <ControlCell
                      // remount to restart the animation
                      key={
                        control.id === lastControl
                          ? `${control.id}-${lastControlCount}`
                          : control.id
                      }
                      control={control}
                      mapping={device.mappings[control.id]}
                      used={control.id === lastControl}
                      selected={selection?.has(control.id)}
                      onClick={() =>
                        selection
                          ? toggleSelected(control.id)
                          : openInputMappingEditor(device, control)
                      }
                    />
                  ) : (
                    <div key={`empty-${rowIndex}-${columnIndex}`} />
                  )
                )
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default InputDevicePage
