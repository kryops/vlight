import {
  ApiInputDeviceEventMessage,
  IdType,
  InputControlEvent,
  InputDevice,
  InputDeviceStatus,
  InputMapping,
} from '@vlight/types'
import { getInputControlDefinitions, inputDeviceTypes } from '@vlight/controls'
import { ensureBetween, logger } from '@vlight/utils'

import { handleApiMessage } from '../services/api'
import { registerApiMessageHandler } from '../services/api/registry'
import { broadcastToSockets } from '../services/http/websocket'
import { masterData } from '../services/masterdata'
import { controlRegistry } from '../controls/registry'
import { buttonMatchingStates, buttonStates } from '../controls/buttons/state'
import { actionsMatch } from '../controls/actions/matching'
import { createButtonHandler } from '../controls/buttons/handler'
import { howLong } from '../util/time'
import { enableInputDevices } from '../services/config'

import { inputDrivers } from './drivers'
import { InputControlFeedback, InputDriverSession } from './drivers/types'
import { getFaderTargetValue, setFaderTargetValue } from './fader-targets'
import {
  findMidiPort,
  getMidiPortNames,
  MidiConnection,
  openMidiConnection,
} from './midi'
import { inputDeviceStatuses } from './state'
import { forgetTaps, isTapSyncFlashing, tapSync } from './tap-sync'

/** How often to look for connected or disconnected devices (in ms). */
const portScanInterval = 2000

/** How often to update the feedback of the devices (in ms). */
const feedbackInterval = 50

/**
 * How long to suspend the feedback of a fader or encoder after it was used (in ms),
 * so that motor faders do not fight against the user.
 */
const feedbackGracePeriod = 500

/** How often the use of the same control is reported to the clients at most (in ms). */
const statusThrottleInterval = 250

/** Delay to collect multiple fader changes before applying them (in ms). */
const faderFlushDelay = 10

interface DeviceRuntime {
  device: InputDevice
  connection?: MidiConnection
  session?: InputDriverSession

  /** Serialized feedback that was last sent to each control. */
  sentFeedback: Map<string, string>

  /** Controls (motor faders) that are currently touched. */
  touchedControls: Set<string>

  /** Time of the last input of each control. */
  lastInputTimes: Map<string, number>

  /** Time the use of a control was last reported to the clients. */
  lastStatusBroadcast: number
}

const runtimes = new Map<IdType, DeviceRuntime>()

/** Fader values (0-1) waiting to be applied, by device and control. */
const pendingFaderValues = new Map<
  IdType,
  Map<string, { mapping: InputMapping; value: number }>
>()
let faderFlushTimeout: ReturnType<typeof setTimeout> | undefined

/** Active state of the button mappings with inline actions. */
const inlineButtonStates = new Map<IdType, boolean>()

const inlineButtonHandler = createButtonHandler(inlineButtonStates, () => {
  // the feedback is updated in the next interval
})

/** IDs of the tap sync button mappings that are currently pressed. */
const pressedTapSyncButtons = new Set<IdType>()

/**
 * Returns the ID to track the state of a button mapping with inline actions
 * or tap sync.
 */
function getInlineButtonId(deviceId: IdType, controlId: string): IdType {
  return `${deviceId}/${controlId}`
}

function getPortPattern(device: InputDevice): string {
  return device.port || inputDeviceTypes[device.type]?.defaultPort || ''
}

function getMidiChannel(device: InputDevice): number {
  return (
    device.midiChannel || inputDeviceTypes[device.type]?.defaultMidiChannel || 1
  )
}

function setStatus(id: IdType, change: Partial<InputDeviceStatus>) {
  const status: InputDeviceStatus = {
    connected: false,
    ...inputDeviceStatuses.get(id),
    ...change,
  }
  inputDeviceStatuses.set(id, status)
  broadcastToSockets({ type: 'input-device-state', id, state: status })
}

function connect(runtime: DeviceRuntime): boolean {
  if (!enableInputDevices) return false

  const { device } = runtime
  const driver = inputDrivers[device.type]
  if (!driver) {
    logger.warn('Unknown input device type', device.type)
    return false
  }

  const connection = openMidiConnection(getPortPattern(device), message =>
    runtime.session?.handleMessage(message)
  )
  if (!connection) return false

  logger.info(
    `Input device "${device.name ?? device.id}" connected (${connection.portName})`
  )
  runtime.connection = connection
  runtime.sentFeedback.clear()
  runtime.touchedControls.clear()
  runtime.session = driver.createSession(
    connection.send,
    (controlId, event) => handleControlEvent(runtime, controlId, event),
    { midiChannel: getMidiChannel(device) }
  )
  setStatus(device.id, { connected: true })
  return true
}

function disconnect(runtime: DeviceRuntime) {
  if (!runtime.connection) return
  logger.info(
    `Input device "${runtime.device.name ?? runtime.device.id}" disconnected`
  )
  closeConnection(runtime)
  setStatus(runtime.device.id, { connected: false })
}

/** Restores the device's normal operation and closes the connection. */
function closeConnection(runtime: DeviceRuntime) {
  try {
    runtime.session?.close?.()
    runtime.connection?.close()
  } catch (e) {
    logger.warn('Closing input device connection failed:', e)
  }
  runtime.connection = undefined
  runtime.session = undefined
}

/** Connects new devices and disconnects removed ones. */
function scanPorts() {
  if (!runtimes.size) return

  const { inputs } = getMidiPortNames()
  for (const runtime of runtimes.values()) {
    const available =
      findMidiPort(inputs, getPortPattern(runtime.device)) !== -1
    if (runtime.connection && !available) disconnect(runtime)
    else if (!runtime.connection && available) connect(runtime)
  }
}

/** Reports the use of a control to the clients, e.g. for the learn mode. */
function reportControlUse(runtime: DeviceRuntime, controlId: string) {
  const { id } = runtime.device
  const status = inputDeviceStatuses.get(id)
  const now = Date.now()
  if (
    status?.lastControl === controlId &&
    now - runtime.lastStatusBroadcast < statusThrottleInterval
  ) {
    return
  }
  runtime.lastStatusBroadcast = now
  setStatus(id, {
    lastControl: controlId,
    lastControlCount: (status?.lastControlCount ?? 0) + 1,
  })
}

function flushFaderValues() {
  faderFlushTimeout = undefined
  for (const values of pendingFaderValues.values()) {
    for (const { mapping, value } of values.values()) {
      if (mapping.type !== 'fader') continue
      setFaderTargetValue(mapping.target, value, {
        coupleOn: mapping.coupleOn,
      })
    }
  }
  pendingFaderValues.clear()
}

function setPendingFaderValue(
  deviceId: IdType,
  controlId: string,
  mapping: InputMapping,
  value: number
) {
  let values = pendingFaderValues.get(deviceId)
  if (!values) {
    values = new Map()
    pendingFaderValues.set(deviceId, values)
  }
  values.set(controlId, { mapping, value: ensureBetween(value, 0, 1) })
  faderFlushTimeout ??= setTimeout(flushFaderValues, faderFlushDelay)
}

function handleControlEvent(
  runtime: DeviceRuntime,
  controlId: string,
  event: InputControlEvent
) {
  const { device, sentFeedback, touchedControls, lastInputTimes } = runtime
  const mapping = device.mappings[controlId] as InputMapping | undefined

  logger.debug('Input device event', device.id, controlId, event)

  const isRelease =
    (event.type === 'button' && !event.down) ||
    (event.type === 'touch' && !event.touched)
  if (!isRelease) reportControlUse(runtime, controlId)

  lastInputTimes.set(controlId, Date.now())

  switch (event.type) {
    case 'button':
      if (mapping?.type === 'actions') {
        inlineButtonHandler.handle(
          getInlineButtonId(device.id, controlId),
          mapping,
          event.down
        )
      } else if (mapping?.type === 'button') {
        handleApiMessage({ type: 'button', id: mapping.id, down: event.down })
      } else if (mapping?.type === 'tap-sync') {
        const inlineId = getInlineButtonId(device.id, controlId)
        if (event.down) {
          pressedTapSyncButtons.add(inlineId)
          tapSync(inlineId, mapping.target)
        } else {
          pressedTapSyncButtons.delete(inlineId)
        }
      }
      // the device may have changed the LED on its own
      sentFeedback.delete(controlId)
      break

    case 'fader':
      if (mapping?.type === 'fader') {
        setPendingFaderValue(device.id, controlId, mapping, event.value)
      }
      // resend after the grace period, e.g. if the value was clamped
      sentFeedback.delete(controlId)
      break

    case 'encoder':
      if (mapping?.type === 'fader') {
        const current =
          pendingFaderValues.get(device.id)?.get(controlId)?.value ??
          getFaderTargetValue(mapping.target) ??
          0
        setPendingFaderValue(
          device.id,
          controlId,
          mapping,
          current + event.delta
        )
      }
      // the device redraws the LED ring from its own value
      sentFeedback.delete(controlId)
      break

    case 'touch':
      if (event.touched) {
        touchedControls.add(controlId)
      } else {
        touchedControls.delete(controlId)
        // move the motor fader to the actual value after the grace period,
        // as motor fader commands may be dropped while touched
        sentFeedback.delete(controlId)
      }
      break
  }
}

function getButtonFeedback(
  deviceId: IdType,
  controlId: string,
  mapping: InputMapping | undefined
): InputControlFeedback {
  switch (mapping?.type) {
    case 'actions': {
      const active = inlineButtonHandler.isActive(
        getInlineButtonId(deviceId, controlId)
      )
      return {
        type: 'button',
        active,
        matching: !active && actionsMatch(mapping.down),
        mapped: true,
        ...(mapping.color && { color: mapping.color }),
      }
    }
    case 'button': {
      const active = !!buttonStates.get(mapping.id)
      return {
        type: 'button',
        active,
        matching: !active && !!buttonMatchingStates.get(mapping.id),
        mapped: true,
        ...(mapping.color && { color: mapping.color }),
      }
    }
    case 'tap-sync':
      return {
        type: 'button',
        // flashes in the speed of the target
        active:
          pressedTapSyncButtons.has(getInlineButtonId(deviceId, controlId)) ||
          isTapSyncFlashing(mapping.target),
        mapped: true,
        ...(mapping.color && { color: mapping.color }),
      }
    default:
      return { type: 'button', active: false, mapped: false }
  }
}

function getValueFeedback(
  mapping: InputMapping | undefined
): InputControlFeedback {
  const value =
    mapping?.type === 'fader' ? (getFaderTargetValue(mapping.target) ?? 0) : 0
  // rounded so that tiny changes do not cause any messages
  return { type: 'value', value: Math.round(value * 1000) / 1000 }
}

/** Sends the feedback for all controls that changed. */
function updateFeedback() {
  const now = Date.now()

  for (const runtime of runtimes.values()) {
    const { device, session, sentFeedback } = runtime
    if (!session) continue

    for (const control of getInputControlDefinitions(device.type)) {
      const { id: controlId, kind } = control
      const mapping = device.mappings[controlId] as InputMapping | undefined

      let feedback: InputControlFeedback
      if (kind === 'button') {
        feedback = getButtonFeedback(device.id, controlId, mapping)
      } else {
        const lastInputTime = runtime.lastInputTimes.get(controlId) ?? 0
        if (
          runtime.touchedControls.has(controlId) ||
          now - lastInputTime < feedbackGracePeriod
        ) {
          continue
        }
        feedback = getValueFeedback(mapping)
      }

      const serialized = JSON.stringify(feedback)
      if (sentFeedback.get(controlId) === serialized) continue
      sentFeedback.set(controlId, serialized)
      session.setFeedback(controlId, feedback)
    }

    session.flush?.()
  }
}

/** Returns the current mapping type of the given inline button ID. */
function getMappingType(inlineId: IdType): InputMapping['type'] | undefined {
  const separatorIndex = inlineId.lastIndexOf('/')
  const deviceId = inlineId.slice(0, separatorIndex)
  const controlId = inlineId.slice(separatorIndex + 1)
  return runtimes.get(deviceId)?.device.mappings[controlId]?.type
}

/** Synchronizes the device runtimes with the master data. */
function reload(reloadState?: boolean) {
  if (reloadState) {
    inlineButtonHandler.clear()
    forgetTaps()
  }

  const devices = masterData.inputDevices

  for (const [id, runtime] of runtimes) {
    if (!devices.some(device => device.id === id)) {
      disconnect(runtime)
      runtimes.delete(id)
      inputDeviceStatuses.delete(id)
      broadcastToSockets({ type: 'input-device-state', id, state: null })
    }
  }

  for (const device of devices) {
    const runtime = runtimes.get(device.id)
    if (!runtime) {
      runtimes.set(device.id, {
        device,
        sentFeedback: new Map(),
        touchedControls: new Set(),
        lastInputTimes: new Map(),
        lastStatusBroadcast: 0,
      })
      if (!inputDeviceStatuses.has(device.id)) {
        inputDeviceStatuses.set(device.id, { connected: false })
      }
      continue
    }

    const oldDevice = runtime.device
    runtime.device = device
    if (
      oldDevice.type !== device.type ||
      getPortPattern(oldDevice) !== getPortPattern(device) ||
      getMidiChannel(oldDevice) !== getMidiChannel(device)
    ) {
      disconnect(runtime)
    }
    // the mappings may have changed
    runtime.sentFeedback.clear()
  }

  // forget the state of inline button mappings that were changed or removed
  for (const inlineId of inlineButtonHandler.getIds()) {
    if (getMappingType(inlineId) !== 'actions') {
      inlineButtonHandler.forget(inlineId)
    }
  }
  forgetTaps(inlineId => getMappingType(inlineId) === 'tap-sync')
  for (const inlineId of pressedTapSyncButtons) {
    if (getMappingType(inlineId) !== 'tap-sync') {
      pressedTapSyncButtons.delete(inlineId)
    }
  }

  scanPorts()
}

function handleEventMessage(message: ApiInputDeviceEventMessage): boolean {
  const runtime = runtimes.get(message.id)
  if (!runtime) {
    logger.warn('no input device found for ID', message.id)
    return false
  }
  handleControlEvent(runtime, message.control, message.event)
  // the incoming message is not broadcast; state changes are broadcast separately
  return false
}

export function initInputs(): void {
  const start = Date.now()

  controlRegistry.register({ reload })
  registerApiMessageHandler('input-device-event', handleEventMessage)

  reload()
  setInterval(scanPorts, portScanInterval)
  setInterval(updateFeedback, feedbackInterval)

  // e.g. switch devices back from special modes
  process.on('exit', () => {
    for (const runtime of runtimes.values()) closeConnection(runtime)
  })

  howLong(start, 'initInputs')
}
