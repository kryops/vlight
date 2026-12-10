import { InputButtonColor } from '@vlight/types'

/** Brightness of the color of inactive buttons, relative to active ones. */
const inactiveBrightness = 0.15

/**
 * Brightness of the color of inactive buttons whose state matches the current state,
 * relative to active ones.
 */
const matchingBrightness = 0.45

/**
 * Returns the color to display for a button with a color:
 * dimmed while inactive, half brightness while matching, full brightness while active.
 */
export function getButtonColor(
  color: InputButtonColor,
  active: boolean,
  matching = false
): InputButtonColor {
  if (active) return color
  const brightness = matching ? matchingBrightness : inactiveBrightness
  return {
    r: color.r * brightness,
    g: color.g * brightness,
    b: color.b * brightness,
  }
}
