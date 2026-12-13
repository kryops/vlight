import { InputButtonColor } from '@vlight/types'
import { logger } from '@vlight/utils'

import { getButtonColor } from './launchpad-utils'
import { InputDriver, InputDriverSession } from './types'

/*
 * Novation Launchpad Mini MK3 in programmer mode, connected through its "MIDI" interface
 * (not the "DAW" one).
 *
 * Based on the "Launchpad Mini [MK3] Programmer's reference manual":
 * - SysEx header: F0h 00h 20h 29h 02h 0Dh ("SysEx message format used by the device")
 * - Programmer / Live mode switch: <header> 0Eh <mode> F7h, 1 = Programmer, 0 = Live
 * - Programmer mode layout: pads send notes 11-88 (row * 10 + column, bottom left = 11),
 *   the top row sends CC 91-98, the right column CC 19-89; CC 99 is the logo.
 *   All of them accept both notes and CCs for lighting.
 * - Note offs are sent as note on with velocity 0.
 * - LED lighting SysEx message: <header> 03h <colourspec>... F7h (up to 81 colourspecs),
 *   colourspec for a static palette colour = 00h <led index> <palette index>,
 *   for RGB = 03h <led index> <r> <g> <b> (0-127 each).
 *
 * The LED changes are collected and sent as a single lighting SysEx message on flush.
 *
 * Incoming messages are accepted on all MIDI channels. The configured MIDI channel is ignored.
 */

const noteOff = 0x80
const noteOn = 0x90
const polyAftertouch = 0xa0
const controlChange = 0xb0
const channelPressure = 0xd0

const sysExHeader = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d]
const sysExEnd = 0xf7
const programmerLiveCommand = 0x0e
const ledLightingCommand = 0x03
const staticLightingType = 0x00
const rgbLightingType = 0x03

const paletteOff = 0
/** Dim white, for mapped buttons without color. */
const paletteDimWhite = 1
/** Medium white, for matching buttons without color. */
const paletteMediumWhite = 2
/** Full white, for active buttons without color. */
const paletteWhite = 3

/** Returns whether the number is a pad of the 8x8 grid (sent as notes). */
function isGridPad(n: number) {
  const row = Math.floor(n / 10)
  const column = n % 10
  return row >= 1 && row <= 8 && column >= 1 && column <= 8
}

/** Returns whether the number is a button of the top row or right column (sent as CCs). */
function isCcButton(n: number) {
  const row = Math.floor(n / 10)
  const column = n % 10
  return (
    (row === 9 && column >= 1 && column <= 8) ||
    (column === 9 && row >= 1 && row <= 8)
  )
}

/** Parses a control ID like `pad-11` into its programmer mode number. */
function parseControlId(controlId: string) {
  const match = /^pad-(\d+)$/.exec(controlId)
  if (!match) return undefined
  const n = +match[1]
  return isGridPad(n) || isCcButton(n) ? n : undefined
}

function toLedValue(value: number) {
  return Math.round((Math.min(Math.max(value, 0), 255) / 255) * 127)
}

function sysEx(command: number, ...data: number[]) {
  return [...sysExHeader, command, ...data, sysExEnd]
}

export const launchpadMiniMk3Driver: InputDriver = {
  createSession: (send, emit): InputDriverSession => {
    send(sysEx(programmerLiveCommand, 1))

    function handleButton(n: number, down: boolean, isCc: boolean) {
      if (isCc ? isCcButton(n) : isGridPad(n)) {
        emit(`pad-${n}`, { type: 'button', down })
      } else {
        logger.debug('Launchpad Mini MK3: unknown button', n, isCc)
      }
    }

    /** Colourspecs waiting to be sent, by LED index. */
    const pendingColourSpecs = new Map<number, number[]>()

    function setPaletteColor(n: number, paletteIndex: number) {
      pendingColourSpecs.set(n, [staticLightingType, n, paletteIndex])
    }

    function setRgbColor(n: number, { r, g, b }: InputButtonColor) {
      pendingColourSpecs.set(n, [
        rgbLightingType,
        n,
        toLedValue(r),
        toLedValue(g),
        toLedValue(b),
      ])
    }

    return {
      handleMessage: message => {
        const [status, data1, data2 = 0] = message
        const type = status & 0xf0

        switch (type) {
          case noteOn:
            handleButton(data1, data2 > 0, false)
            break
          case noteOff:
            handleButton(data1, false, false)
            break
          case controlChange:
            handleButton(data1, data2 > 0, true)
            break
          case polyAftertouch:
          case channelPressure:
            // pressure is not supported
            break
          default:
            logger.debug('Launchpad Mini MK3: unknown message', message)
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
        if (!pendingColourSpecs.size) return
        send(
          sysEx(ledLightingCommand, ...[...pendingColourSpecs.values()].flat())
        )
        pendingColourSpecs.clear()
      },

      close: () => {
        pendingColourSpecs.clear()
        send(sysEx(programmerLiveCommand, 0))
      },
    }
  },
}
