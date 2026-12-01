import { logger } from '@vlight/utils'

import { InputDriver, InputDriverSession } from './types'

/*
 * Behringer X-Touch Compact in Standard (MIDI) mode, preset layer A (factory mapping).
 *
 * Based on the MIDI map and RX MIDI data of the quick start guide,
 * corrected by hardware observations of other projects
 * (github.com/jetsonhacks/xtouch-compact, github.com/NorthBoundWisdom/XTouchCompactDev).
 *
 * Sent by the device (on the preset's channel, accepted on any channel here):
 * - Faders 1-9: CC 1-9 (0-127, bottom to top)
 * - Fader touch 1-9: CC 101-109 (127 = touched, 0 = released)
 * - Encoders 1-16: CC 10-25 (accelerated absolute 0-127, clamped at the boundaries)
 * - Encoder pushes 1-16: notes 0-15
 * - Buttons 1-39: notes 16-54 (note on 127 = pressed, note off = released)
 *
 * Received by the device, only on its configurable "global" MIDI channel:
 * - Motor faders 1-9: CC 1-9 (ignored while touched, so they must be resent)
 * - Encoder LED rings 1-16: CC 26-41 (0 = off, 1-13 = single LED)
 * - Button LEDs 1-39: notes 0-38, i.e. the button's note - 16
 *   (velocity 0 = off, 2 = on, 3 = blinking; 1 is documented as "on", but leaves it off)
 * - Operation mode: CC 127 (0 = Standard)
 * - Layer: program change (0 = layer A); needed after a cold boot to activate the faders
 */

const noteOff = 0x80
const noteOn = 0x90
const controlChange = 0xb0
const programChange = 0xc0

const faderCount = 9
const firstFaderCc = 1
const firstTouchCc = 101
const encoderCount = 16
const firstEncoderCc = 10
const firstEncoderRingCc = 26
const buttonCount = 39
const firstButtonNote = 16
const firstButtonLedNote = 0
const firstEncoderPushNote = 0
const modeCc = 127

const ledOff = 0
const ledOn = 2

const ringLedCount = 13

/** Returns the 1-based index of a number within a range, or `undefined`. */
function getIndex(value: number, first: number, count: number) {
  const index = value - first + 1
  return index >= 1 && index <= count ? index : undefined
}

/** Parses a control ID like `fader-3` into its 1-based index. */
function parseControlId(controlId: string, prefix: string) {
  const match = new RegExp(`^${prefix}-(\\d+)$`).exec(controlId)
  return match ? +match[1] : undefined
}

function toMidiValue(fraction: number) {
  return Math.round(Math.min(Math.max(fraction, 0), 1) * 127)
}

/** Maps a value (0-1) to the LED ring of an encoder (0 = all off, 1-13 = single LED). */
function toRingValue(fraction: number) {
  if (fraction <= 0) return 0
  return 1 + Math.round(Math.min(fraction, 1) * (ringLedCount - 1))
}

export const xTouchCompactDriver: InputDriver = {
  createSession: (send, emit, { midiChannel }): InputDriverSession => {
    /** Last absolute value of each encoder, to compute relative changes. */
    const lastEncoderValues = new Map<number, number>()

    const channel = Math.min(Math.max(midiChannel, 1), 16) - 1

    send([controlChange | channel, modeCc, 0])
    send([programChange | channel, 0])

    function handleEncoder(index: number, value: number) {
      const lastValue = lastEncoderValues.get(index)
      lastEncoderValues.set(index, value)

      let steps: number
      if (lastValue === undefined) {
        // unknown start position: we can only guess the direction at the boundaries
        steps = value === 127 ? 1 : value === 0 ? -1 : 0
      } else if (value === lastValue) {
        // turning further at a boundary
        steps = value === 127 ? 1 : value === 0 ? -1 : 0
      } else {
        steps = value - lastValue
      }

      if (steps !== 0) {
        emit(`encoder-${index}`, { type: 'encoder', delta: steps / 127 })
      }
    }

    function handleNote(note: number, down: boolean) {
      const push = getIndex(note, firstEncoderPushNote, encoderCount)
      if (push) return emit(`encoder-${push}-push`, { type: 'button', down })

      const button = getIndex(note, firstButtonNote, buttonCount)
      if (button) return emit(`button-${button}`, { type: 'button', down })

      logger.debug('X-Touch Compact: unknown note', note)
    }

    function handleControlChange(cc: number, value: number) {
      const fader = getIndex(cc, firstFaderCc, faderCount)
      if (fader) {
        return emit(`fader-${fader}`, { type: 'fader', value: value / 127 })
      }

      const touch = getIndex(cc, firstTouchCc, faderCount)
      if (touch) {
        return emit(`fader-${touch}`, { type: 'touch', touched: value >= 64 })
      }

      const encoder = getIndex(cc, firstEncoderCc, encoderCount)
      if (encoder) return handleEncoder(encoder, value)

      // e.g. the pedal inputs (CC 26/27), which also send without a pedal attached
      logger.debug('X-Touch Compact: unknown control change', cc, value)
    }

    return {
      handleMessage: message => {
        const [status, data1, data2 = 0] = message
        const type = status & 0xf0

        switch (type) {
          case noteOn:
            handleNote(data1, data2 > 0)
            break
          case noteOff:
            handleNote(data1, false)
            break
          case controlChange:
            handleControlChange(data1, data2)
            break
          default:
            logger.debug('X-Touch Compact: unknown message', message)
        }
      },

      setFeedback: (controlId, feedback) => {
        if (feedback.type === 'value') {
          const fader = parseControlId(controlId, 'fader')
          if (fader) {
            send([
              controlChange | channel,
              firstFaderCc + fader - 1,
              toMidiValue(feedback.value),
            ])
            return
          }

          const encoder = parseControlId(controlId, 'encoder')
          if (encoder) {
            send([
              controlChange | channel,
              firstEncoderRingCc + encoder - 1,
              toRingValue(feedback.value),
            ])
          }
          return
        }

        // encoder pushes do not have LEDs
        const button = parseControlId(controlId, 'button')
        if (button) {
          send([
            noteOn | channel,
            firstButtonLedNote + button - 1,
            feedback.active ? ledOn : ledOff,
          ])
        }
      },
    }
  },
}
