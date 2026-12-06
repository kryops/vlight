import { InputDeviceLayoutSection } from './types'
import { button, range } from './helpers'

/**
 * Layout of a Novation Launchpad with an 8x8 grid, a top row and a right column.
 *
 * The control IDs use the programmer mode numbering (`row * 10 + column`, bottom left = 11),
 * including the top row (91-98) and the right column (19-89),
 * even if the device uses different numbers itself.
 *
 * @param topLabels labels of the top row, from left to right
 * @param rightLabels labels of the right column, from top to bottom
 */
export function launchpadLayout(
  topLabels: string[],
  rightLabels: string[]
): InputDeviceLayoutSection[] {
  const pad = (n: number, label = `Pad ${n}`) =>
    button(`pad-${n}`, label, 'rgb')

  return [
    {
      rows: [
        // the logo (99) is not a button
        [...topLabels.map((label, index) => pad(91 + index, label)), null],
        ...range(8)
          .reverse()
          .map(row => [
            ...range(8).map(column => pad(row * 10 + column)),
            pad(row * 10 + 9, rightLabels[8 - row]),
          ]),
      ],
    },
  ]
}
