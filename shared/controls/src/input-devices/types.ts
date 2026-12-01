/**
 * The kind of a control of an input device:
 * - `button`: can be pressed and released
 * - `fader`: sends absolute values (and may be motorized)
 * - `encoder`: sends relative changes (endless rotary encoders)
 */
export type InputControlKind = 'button' | 'fader' | 'encoder'

/**
 * The LED of a button:
 * - `on-off`: can only be turned on and off (or blink)
 * - `rgb`: can display arbitrary colors
 */
export type InputControlLed = 'on-off' | 'rgb'

/** A single control of an input device type. */
export interface InputControlDefinition {
  /** ID of the control, used as key for the mappings. */
  id: string
  kind: InputControlKind
  label: string

  /** The LED of a button; buttons without LEDs do not display their state. */
  led?: InputControlLed
}

/**
 * A visual section of the device layout.
 *
 * Each row is displayed from left to right; `null` entries are empty cells.
 */
export interface InputDeviceLayoutSection {
  rows: Array<Array<InputControlDefinition | null>>
}

/** Definition of an input device type, independent of its driver. */
export interface InputDeviceTypeDefinition {
  /** Display name. */
  name: string

  /** Part of the (MIDI) port name the device is detected by (case-insensitive). */
  defaultPort: string

  /**
   * MIDI channel (1-16) the device receives feedback on by default.
   *
   * Not set if the channel is fixed by the protocol (e.g. because it selects
   * the lighting mode); it cannot be configured then.
   */
  defaultMidiChannel?: number

  /** Hint how to find out or change the device's MIDI channel. */
  midiChannelHint?: string

  /** The device's controls as displayed in the UI, roughly like on the device. */
  layout: InputDeviceLayoutSection[]
}
