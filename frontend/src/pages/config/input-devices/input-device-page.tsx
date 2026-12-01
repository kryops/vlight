import { css } from '@linaria/core'
import { InputDevice, InputMapping } from '@vlight/types'
import {
  getInputControlDefinition,
  InputControlDefinition,
  inputDeviceTypes,
} from '@vlight/controls'
import { useEffect, useEffectEvent, useState } from 'react'
import { useParams } from 'react-router'

import { editEntity } from '../../../api'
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
import { iconEdit, iconLearn } from '../../../ui/icons'
import { okCancel } from '../../../ui/overlays/buttons'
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

import { InputMappingEditor } from './input-mapping-editor'
import { describeInputMapping } from './input-mapping-utils'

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

const learnButton = css`
  display: inline-flex;
  align-items: center;
  gap: ${baseline()};
  padding: ${baseline(1)} ${baseline(3)};
  border: 1px solid ${textShade(2)};
  background: transparent;
  color: inherit;
  cursor: pointer;
`

const learnButtonActive = css`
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
 * Opens a dialog to edit the mapping of a single control,
 * and saves the device when confirmed.
 */
async function openInputMappingEditor(
  device: InputDevice,
  control: InputControlDefinition
) {
  let newMapping: InputMapping | undefined = device.mappings[control.id]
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
  if (!result) return

  // the device may have changed in the meantime
  const currentDevice =
    apiState.rawMasterData?.inputDevices.find(it => it.id === device.id) ??
    device
  const mappings = { ...currentDevice.mappings }
  if (newMapping) mappings[control.id] = newMapping
  else delete mappings[control.id]
  editEntity('inputDevices', { ...currentDevice, mappings })
}

function ControlCell({
  control,
  mapping,
  used,
  onClick,
}: {
  control: InputControlDefinition
  mapping: InputMapping | undefined
  used: boolean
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
        used && usedCell
      )}
      onClick={onClick}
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

  const lastControl = status?.lastControl
  const lastControlCount = status?.lastControlCount

  const onControlUsed = useEffectEvent((controlId: string) => {
    if (!device) return
    const control = getInputControlDefinition(device.type, controlId)
    if (!control) return
    setLearn(false)
    void openInputMappingEditor(device, control)
  })

  // learn mode: wait for the next use of a control on the device
  useEffect(() => {
    if (!learn || !id) return
    const startCount = apiState.inputDevices[id]?.lastControlCount
    return apiStateEmitter.on('inputDevices', () => {
      const current = apiState.inputDevices[id]
      if (current?.lastControl && current.lastControlCount !== startCount) {
        onControlUsed(current.lastControl)
      }
    })
  }, [learn, id])

  if (!device) return null

  const typeDefinition = inputDeviceTypes[device.type]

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
        <BackLink>{device.name ?? typeDefinition?.name ?? device.id}</BackLink>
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
          className={cx(learnButton, learn && learnButtonActive)}
          onClick={() => setLearn(!learn)}
          aria-pressed={learn}
        >
          <Icon icon={iconLearn} inline /> Learn
        </button>
        {learn && (
          <span className={hint}>
            Use a control on the device to edit its mapping.
          </span>
        )}
      </div>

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
                      onClick={() => openInputMappingEditor(device, control)}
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
