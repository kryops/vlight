import { logger } from '@vlight/utils'

type MidiModule = typeof import('@julusian/midi')
type MidiInput = InstanceType<MidiModule['Input']>
type MidiOutput = InstanceType<MidiModule['Output']>

let midiModule: MidiModule | null | undefined

/**
 * Loads the native MIDI module lazily, so that the backend keeps working
 * if it is not available on the current platform (e.g. ALSA missing).
 */
function getMidiModule(): MidiModule | null {
  if (midiModule === undefined) {
    try {
      midiModule = require('@julusian/midi') as MidiModule
    } catch (e) {
      logger.error('MIDI is not available:', e)
      midiModule = null
    }
  }
  return midiModule
}

/** A bidirectional connection to a MIDI device. */
export interface MidiConnection {
  /** The name of the input port. */
  portName: string

  /** Sends a raw MIDI message to the device. */
  send: (message: number[]) => void

  /** Closes the connection. */
  close: () => void
}

let portScanInput: MidiInput | undefined
let portScanOutput: MidiOutput | undefined

function getPortNames(port: MidiInput | MidiOutput): string[] {
  return Array.from({ length: port.getPortCount() }, (_, index) =>
    port.getPortName(index)
  )
}

/**
 * Returns the names of all available MIDI input and output ports.
 */
export function getMidiPortNames(): { inputs: string[]; outputs: string[] } {
  const midi = getMidiModule()
  if (!midi) return { inputs: [], outputs: [] }

  portScanInput ??= new midi.Input()
  portScanOutput ??= new midi.Output()
  return {
    inputs: getPortNames(portScanInput),
    outputs: getPortNames(portScanOutput),
  }
}

/** Returns the index of the first port name that contains the given pattern (case-insensitive). */
export function findMidiPort(portNames: string[], pattern: string): number {
  const lowerCasePattern = pattern.toLowerCase()
  return portNames.findIndex(name =>
    name.toLowerCase().includes(lowerCasePattern)
  )
}

/**
 * Opens a connection to the first MIDI device whose port name contains the given pattern.
 *
 * Returns `undefined` if no such device is available.
 *
 * @param onMessage called for each incoming MIDI message
 */
export function openMidiConnection(
  pattern: string,
  onMessage: (message: number[]) => void
): MidiConnection | undefined {
  const midi = getMidiModule()
  if (!midi) return undefined

  const { inputs, outputs } = getMidiPortNames()
  const inputIndex = findMidiPort(inputs, pattern)
  if (inputIndex === -1) return undefined
  const outputIndex = findMidiPort(outputs, pattern)

  const input = new midi.Input()
  let output: MidiOutput | undefined

  try {
    input.on('message', (_deltaTime: number, message: number[]) =>
      onMessage(message)
    )
    input.openPort(inputIndex)

    if (outputIndex !== -1) {
      output = new midi.Output()
      output.openPort(outputIndex)
    }
  } catch (e) {
    logger.error('Opening MIDI port failed:', e)
    input.closePort()
    output?.closePort()
    return undefined
  }

  return {
    portName: inputs[inputIndex],
    send: message => {
      try {
        output?.sendMessage(message)
      } catch (e) {
        logger.warn('Sending MIDI message failed:', e)
      }
    },
    close: () => {
      input.removeAllListeners()
      input.closePort()
      output?.closePort()
    },
  }
}
