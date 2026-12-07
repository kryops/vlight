import { Action } from './action'
import { ProgrammableButtonDownAction, ProgrammableButtonMode } from './button'
import { DbEntity, Dictionary, EntityMembers, IdType } from './util'

/**
 * The supported types of external input devices.
 *
 * Each type is handled by a driver in the backend, and defines its controls
 * (see `@vlight/controls`).
 */
export type InputDeviceType =
  | 'x-touch-compact'
  | 'launchpad-mini-mk3'
  | 'launchpad-mk2'

/** An RGB color (0-255 per channel). */
export interface InputButtonColor {
  r: number
  g: number
  b: number
}

/** Properties shared by all mappings. */
export interface InputMappingBase {
  /**
   * Label to display in the UI instead of the description of the mapping.
   */
  label?: string
}

/** Properties shared by all button mappings. */
export interface InputButtonMappingBase extends InputMappingBase {
  /**
   * Color of the button's LED, if the device supports RGB LEDs.
   *
   * Displayed dimmed while the button is inactive, and at full brightness while it is active.
   * Without a color, dim and bright white are used. Unmapped buttons are off.
   */
  color?: InputButtonColor
}

/**
 * Maps a button of an input device to a list of actions,
 * like a {@link ProgrammableButton}.
 */
export interface InputButtonActionsMapping extends InputButtonMappingBase {
  type: 'actions'

  /**
   * Controls when the actions are executed.
   *
   * Defaults to `flash`.
   */
  mode?: ProgrammableButtonMode

  /** Actions to execute when the button is pressed. */
  down: ProgrammableButtonDownAction[]

  /**
   * Actions to execute when the button is released
   * (or pressed a second time in `toggle` mode).
   */
  up: Action[]
}

/**
 * Maps a button of an input device to an existing {@link ProgrammableButton},
 * pressing and releasing it like in the UI.
 */
export interface InputButtonReferenceMapping extends InputButtonMappingBase {
  type: 'button'

  /** ID of the programmable button. */
  id: IdType
}

/** Tap sync for the global speed. */
export interface GlobalSpeedTapSyncTarget {
  type: 'global-speed'
}

/**
 * Tap sync for the speed of one or multiple live chases, live movements,
 * or the gradient speed of live memories.
 *
 * Entities that are synced to the global speed sync the global speed instead.
 */
export interface LiveEntityTapSyncTarget {
  type: 'live-chase' | 'live-movement' | 'live-memory'
  ids: IdType[]
}

/** A speed that can be set by tapping a button repeatedly. */
export type TapSyncTarget = GlobalSpeedTapSyncTarget | LiveEntityTapSyncTarget

/** The type of a {@link TapSyncTarget}. */
export type TapSyncTargetType = TapSyncTarget['type']

/**
 * Maps a button of an input device to a tap sync:
 * Tapping it repeatedly sets the target's speed to the time between the taps,
 * like the tap sync buttons in the UI.
 */
export interface InputButtonTapSyncMapping extends InputButtonMappingBase {
  type: 'tap-sync'
  target: TapSyncTarget
}

/** Mapping of a button of an input device. */
export type InputButtonMapping =
  | InputButtonActionsMapping
  | InputButtonReferenceMapping
  | InputButtonTapSyncMapping

/** Controls a single DMX channel. */
export interface ChannelFaderTarget {
  type: 'channel'

  /** DMX channel (1-512). */
  channel: number
}

/** Controls the global DMX master. */
export interface DmxMasterFaderTarget {
  type: 'dmx-master'
}

/** Controls the global speed. */
export interface GlobalSpeedFaderTarget {
  type: 'global-speed'
}

/** Controls a channel of one or multiple fixtures. */
export interface FixtureFaderTarget {
  type: 'fixture'
  members: EntityMembers

  /** The fixture channel type, e.g. `m` or `r`. */
  channel: string
}

/** Controls a channel of one or multiple fixture groups. */
export interface FixtureGroupFaderTarget {
  type: 'fixture-group'
  ids: IdType[]

  /** The fixture channel type, e.g. `m` or `r`. */
  channel: string
}

/** Controls the value of one or multiple memories. */
export interface MemoryFaderTarget {
  type: 'memory'
  ids: IdType[]
}

/** Controls a property of one or multiple live memories. */
export interface LiveMemoryFaderTarget {
  type: 'live-memory'
  ids: IdType[]
  property: 'value' | 'gradientSpeed'
}

/** Controls a property of one or multiple live chases. */
export interface LiveChaseFaderTarget {
  type: 'live-chase'
  ids: IdType[]
  property: 'value' | 'speed' | 'fade' | 'light'
}

/** Controls a property of one or multiple live movements. */
export interface LiveMovementFaderTarget {
  type: 'live-movement'
  ids: IdType[]
  property:
    | 'scaleX'
    | 'scaleY'
    | 'rotation'
    | 'rotationOffset'
    | 'spreadX'
    | 'offset'
    | 'speed'
}

/**
 * A value that can be controlled by a fader (or encoder) of an input device.
 *
 * The values are scaled like the corresponding faders in the UI.
 * For multiple entities, the first one is used to display the current value.
 */
export type FaderTarget =
  | ChannelFaderTarget
  | DmxMasterFaderTarget
  | GlobalSpeedFaderTarget
  | FixtureFaderTarget
  | FixtureGroupFaderTarget
  | MemoryFaderTarget
  | LiveMemoryFaderTarget
  | LiveChaseFaderTarget
  | LiveMovementFaderTarget

/** The type of a {@link FaderTarget}. */
export type FaderTargetType = FaderTarget['type']

/**
 * Maps a fader or encoder of an input device to a value.
 */
export interface InputFaderMapping extends InputMappingBase {
  type: 'fader'
  target: FaderTarget

  /**
   * Couples the `on` state of the target's entities to the value:
   * Moving the fader (or encoder) above 0 turns them on, moving it to 0 turns them off.
   *
   * They can still be turned on and off independently, e.g. in the UI.
   *
   * Only supported by intensity values of entities that can be turned on and off.
   *
   * Defaults to `false`.
   */
  coupleOn?: boolean
}

/** Mapping of a single control of an input device. */
export type InputMapping = InputButtonMapping | InputFaderMapping

/**
 * An external input device (e.g. a MIDI controller) with the mappings of its controls.
 */
export interface InputDevice extends DbEntity {
  /** Display name. */
  name?: string

  /** The device type, which determines the driver and available controls. */
  type: InputDeviceType

  /**
   * Part of the (MIDI) port name to connect to (case-insensitive),
   * e.g. to distinguish multiple devices of the same type.
   *
   * Defaults to the default port name of the device type.
   */
  port?: string

  /**
   * MIDI channel (1-16) the device receives feedback on, e.g. LEDs and motor faders.
   *
   * Defaults to the default MIDI channel of the device type.
   */
  midiChannel?: number

  /** The mappings by control ID. Unmapped controls do nothing. */
  mappings: Dictionary<InputMapping>
}

/** Runtime status of an {@link InputDevice}. */
export interface InputDeviceStatus {
  /** Whether the device is currently connected. */
  connected: boolean

  /** The ID of the control that was used most recently. */
  lastControl?: string

  /**
   * Incremented with each reported use of a control,
   * so that repeatedly using the same control can be detected.
   */
  lastControlCount?: number
}

/**
 * A normalized event of a single control of an input device:
 * - `button`: a button was pressed or released
 * - `fader`: an absolute value between 0 and 1
 * - `encoder`: a relative change as fraction of the full range (-1 to 1)
 * - `touch`: a (motor) fader was touched or released
 */
export type InputControlEvent =
  | { type: 'button'; down: boolean }
  | { type: 'fader'; value: number }
  | { type: 'encoder'; delta: number }
  | { type: 'touch'; touched: boolean }
