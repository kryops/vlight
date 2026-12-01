import { InputControlDefinition, InputControlLed } from './types'

export function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1)
}

export function button(
  id: string,
  label: string,
  led?: InputControlLed
): InputControlDefinition {
  return { id, kind: 'button', label, ...(led && { led }) }
}
