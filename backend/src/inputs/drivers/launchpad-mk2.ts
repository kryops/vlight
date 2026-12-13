import { InputButtonColor } from '@vlight/types'
import { logger } from '@vlight/utils'

import { getButtonColor } from './launchpad-utils'
import { InputDriver, InputDriverSession } from './types'

/*
 * Novation Launchpad MK2 in session layout.
 *
 * Based on the "Launchpad MK2 Programmer's Reference Manual":
 * - SysEx header: F0h 00h 20h 29h 02h 18h
 * - Layout selection: <header> 22h <layout> F7h, 0 = Session
 * - Session layout: pads send notes 11-88 (row * 10 + column, bottom left = 11),
 *   the right column sends notes 19-89, the top row sends CC 104-111.
 *   Note offs are sent as note on with velocity 0.
 * - Setting LEDs by palette SysEx: <header> 0Ah <led> <palette index> F7h,
 *   <led> <palette index> can be repeated up to 80 times;
 *   the top row uses the LED numbers 104-111.
 * - Setting LEDs by RGB SysEx: <header> 0Bh <led> <r> <g> <b> F7h (0-63 each),
 *   <led> <r> <g> <b> can be repeated up to 80 times.
 * - Setting all LEDs: <header> 0Eh <palette index> F7h
 *
 * The control IDs of the top row are mapped to 91-98 to match the other Launchpads.
 *
 * The LED changes are collected and sent as (at most) one palette
 * and one RGB SysEx message on flush.
 *
 * Incoming messages are accepted on all MIDI channels. The configured MIDI channel is ignored.
 */

const noteOff = 0x80
const noteOn = 0x90
const polyAftertouch = 0xa0
const controlChange = 0xb0
const channelPressure = 0xd0

const sysExHeader = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x18]
const sysExEnd = 0xf7
const layoutCommand = 0x22
const sessionLayout = 0x00
const paletteCommand = 0x0a
const rgbCommand = 0x0b
const allLedsCommand = 0x0e

/** CC (and LED number) of the leftmost button of the top row. */
const topRowOffset = 104
/** Control number of the leftmost button of the top row. */
const topRowControlOffset = 91

const paletteOff = 0
/** Dim white, for mapped buttons without color. */
const paletteDimWhite = 1
/** Medium white, for matching buttons without color. */
const paletteMediumWhite = 2
/** Full white, for active buttons without color. */
const paletteWhite = 3

/** Returns whether the number is a pad of the 8x8 grid or the right column (sent as notes). */
function isNotePad(n: number) {
  const row = Math.floor(n / 10)
  const column = n % 10
  return row >= 1 && row <= 8 && column >= 1 && column <= 9
}

/** Returns whether the number is a CC of the top row. */
function isTopRowCc(n: number) {
  return n >= topRowOffset && n < topRowOffset + 8
}

/**
 * Parses a control ID like `pad-11` into its MIDI number
 * (note, or CC for the top row).
 */
function parseControlId(controlId: string) {
  const match = /^pad-(\d+)$/.exec(controlId)
  if (!match) return undefined
  const n = +match[1]
  if (isNotePad(n)) return n
  if (n >= topRowControlOffset && n < topRowControlOffset + 8) {
    return n - topRowControlOffset + topRowOffset
  }
  return undefined
}

function toLedValue(value: number) {
  return Math.round((Math.min(Math.max(value, 0), 255) / 255) * 63)
}

function sysEx(command: number, ...data: number[]) {
  return [...sysExHeader, command, ...data, sysExEnd]
}

export const launchpadMk2Driver: InputDriver = {
  createSession: (send, emit): InputDriverSession => {
    send(sysEx(layoutCommand, sessionLayout))

    function handleNote(n: number, down: boolean) {
      if (isNotePad(n)) emit(`pad-${n}`, { type: 'button', down })
      else logger.debug('Launchpad MK2: unknown note', n)
    }

    function handleCc(n: number, down: boolean) {
      if (isTopRowCc(n)) {
        emit(`pad-${n - topRowOffset + topRowControlOffset}`, {
          type: 'button',
          down,
        })
      } else {
        logger.debug('Launchpad MK2: unknown CC', n)
      }
    }

    /** Palette colors waiting to be sent, by LED number. */
    const pendingPaletteColors = new Map<number, number[]>()
    /** RGB colors waiting to be sent, by LED number. */
    const pendingRgbColors = new Map<number, number[]>()

    function setPaletteColor(n: number, paletteIndex: number) {
      pendingRgbColors.delete(n)
      pendingPaletteColors.set(n, [n, paletteIndex])
    }

    function setRgbColor(n: number, { r, g, b }: InputButtonColor) {
      pendingPaletteColors.delete(n)
      pendingRgbColors.set(n, [n, toLedValue(r), toLedValue(g), toLedValue(b)])
    }

    function sendPending(command: number, pending: Map<number, number[]>) {
      if (!pending.size) return
      send(sysEx(command, ...[...pending.values()].flat()))
      pending.clear()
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
            handleCc(data1, data2 > 0)
            break
          case polyAftertouch:
          case channelPressure:
            // not sent by the device
            break
          default:
            logger.debug('Launchpad MK2: unknown message', message)
        }
      },

      setFeedback: (controlId, feedback) => {
        if (feedback.type !== 'button') return
        const n = parseControlId(controlId)
        if (!n) return

        if (!feedback.mapped) setPaletteColor(n, paletteOff)
        else if (feedback.color) {
          setRgbColor(
            n,
            getButtonColor(feedback.color, feedback.active, feedback.matching)
          )
        } else {
          setPaletteColor(
            n,
            feedback.active
              ? paletteWhite
              : feedback.matching
                ? paletteMediumWhite
                : paletteDimWhite
          )
        }
      },

      flush: () => {
        sendPending(paletteCommand, pendingPaletteColors)
        sendPending(rgbCommand, pendingRgbColors)
      },

      close: () => {
        pendingPaletteColors.clear()
        pendingRgbColors.clear()
        send(sysEx(allLedsCommand, paletteOff))
      },
    }
  },
}
