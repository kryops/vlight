import { InputDeviceLayoutSection, InputDeviceTypeDefinition } from './types'
import { button, range } from './helpers'

/**
 * Novation Launchpad Mini MK3 in programmer mode.
 *
 * The control IDs use the programmer mode numbering (`row * 10 + column`, bottom left = 11),
 * including the top row (91-98) and the right column (19-89).
 */
function launchpadMiniMk3Layout(): InputDeviceLayoutSection[] {
  const topLabels = [
    'Up',
    'Down',
    'Left',
    'Right',
    'Session',
    'Drums',
    'Keys',
    'User',
  ]
  const pad = (n: number, label = `Pad ${n}`) =>
    button(`pad-${n}`, label, 'rgb')
  const rightLabel = (row: number) =>
    row === 1 ? 'Stop Solo Mute' : `Scene ${9 - row}`

  return [
    {
      rows: [
        // the logo (99) is not a button
        [...topLabels.map((label, index) => pad(91 + index, label)), null],
        ...range(8)
          .reverse()
          .map(row => [
            ...range(8).map(column => pad(row * 10 + column)),
            pad(row * 10 + 9, rightLabel(row)),
          ]),
      ],
    },
  ]
}

/** Novation Launchpad Mini MK3 in programmer mode. */
export const launchpadMiniMk3: InputDeviceTypeDefinition = {
  name: 'Novation Launchpad Mini MK3',
  // the "MIDI" interface, not the "DAW" one; also matches the name truncated by ALSA
  defaultPort: 'LPMiniMK3 MI',
  layout: launchpadMiniMk3Layout(),
}
