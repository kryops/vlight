import { InputButtonColor } from '@vlight/types'

/** Brightness of the color of inactive buttons, relative to active ones. */
const inactiveBrightness = 0.15

/**
 * Returns the color to display for a button with a color:
 * dimmed while inactive, full brightness while active.
 */
export function getButtonColor(
  color: InputButtonColor,
  active: boolean
): InputButtonColor {
  if (active) return color
  return {
    r: color.r * inactiveBrightness,
    g: color.g * inactiveBrightness,
    b: color.b * inactiveBrightness,
  }
}
