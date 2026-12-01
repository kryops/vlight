import {
  InputControlDefinition,
  InputDeviceLayoutSection,
  InputDeviceTypeDefinition,
} from './types'
import { button, range } from './helpers'

function xTouchCompactLayout(): InputDeviceLayoutSection[] {
  const encoder = (n: number): InputControlDefinition => ({
    id: `encoder-${n}`,
    kind: 'encoder',
    label: `Encoder ${n}`,
  })
  const encoderPush = (n: number) =>
    button(`encoder-${n}-push`, `Encoder ${n} Push`)
  const ledButton = (n: number) =>
    button(`button-${n}`, `Button ${n}`, 'on-off')
  const fader = (n: number): InputControlDefinition => ({
    id: `fader-${n}`,
    kind: 'fader',
    label: n === 9 ? 'Main Fader' : `Fader ${n}`,
  })

  // numbered like the device's LEDs, see the MIDI map of the quick start guide
  return [
    {
      rows: [
        [...range(8).map(encoder), null],
        [...range(8).map(encoderPush), null],
        // upper top, mid, and bottom rows
        [...range(8).map(n => ledButton(n)), null],
        [...range(8).map(n => ledButton(n + 8)), null],
        [...range(8).map(n => ledButton(n + 16)), null],
        range(9).map(fader),
        // lower row: one button below each fader
        range(9).map(n => ledButton(n + 24)),
      ],
    },
    {
      rows: [
        // right area: encoders 9-16 and buttons 34-39 in pairs
        ...[9, 11, 13, 15].flatMap(n => [
          [encoder(n), encoder(n + 1)],
          [encoderPush(n), encoderPush(n + 1)],
        ]),
        ...[34, 36, 38].map(n => [ledButton(n), ledButton(n + 1)]),
      ],
    },
  ]
}

/** Behringer X-Touch Compact in standard mode. */
export const xTouchCompact: InputDeviceTypeDefinition = {
  name: 'Behringer X-Touch Compact',
  defaultPort: 'X-Touch Compact',
  defaultMidiChannel: 1,
  midiChannelHint:
    'The "global" MIDI channel configured on the device, which may differ from the channel it sends on.',
  layout: xTouchCompactLayout(),
}
