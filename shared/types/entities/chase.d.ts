import { ValueOrRandom } from '../util'

import { FixtureOrder } from './fixture'
import { DbEntity, Dictionary, EntityMembers, GlobalSpeedSync } from './util'

/**
 * A state of fixture channels that can contain random values computed from a set
 * or a range of possible values.
 */
export type RandomChannels = Dictionary<ValueOrRandom<number>>

/**
 * A color definition for a {@link LiveChase}, which may contain random values.
 */
export interface ChaseColor {
  /** The channels that define this color. */
  channels: RandomChannels

  /** default: 1 */
  // distribution?: number
}

/**
 * Preset for live chase colors.
 */
export interface ChaseColorPreset extends DbEntity {
  /** The name of the preset. */
  name: string

  /** The persisted chase colors. */
  colors: ChaseColor[]
}

/**
 * Controls which members of a {@link LiveChase} are selected for each step:
 * - `random`: random members
 * - otherwise: a window of consecutive members in the given order that moves with each step
 */
export type LiveChaseOrder = 'random' | FixtureOrder

/**
 * The direction in which the selection window of an ordered {@link LiveChase} moves:
 * - `forward`: from the first to the last member, then starting over
 * - `backward`: from the last to the first member, then starting over
 * - `ping-pong`: back and forth between the first and the last member
 */
export type LiveChaseOrderDirection = 'forward' | 'backward' | 'ping-pong'

/**
 * How far the selection window of an ordered {@link LiveChase} moves with each step:
 * - `member`: by one member
 * - `selection`: by the size of the selection, so consecutive steps do not overlap
 */
export type LiveChaseOrderAdvance = 'member' | 'selection'

/**
 * How the selection window of an ordered {@link LiveChase} behaves at the ends of the member list:
 * - `wrap`: the window wraps around to the other end (`ping-pong`: it bounces back at both ends)
 * - `fill`: the window enters and leaves at the ends, so the members are filled up and then
 *   reduced from the other end (`ping-pong`: it bounces back when it is fully inside at the end,
 *   so the members are filled up and reduced again from the same end)
 * - `fill-all`: like `fill`, but always fills up all members before reducing them again,
 *   regardless of the {@link LiveChase.light} value. When advancing by `selection`,
 *   the light value controls how many members are added/removed with each step.
 */
export type LiveChaseOrderEdges = 'wrap' | 'fill' | 'fill-all'

/**
 * Controls how colors are chosen for each step of a {@link LiveChase}:
 * - `random`: randomly
 * - `equal`: (only for the `random` color mode) the selected members are distributed
 *   equally across all colors, in random order
 * - `sequential`:
 *   - for the `random` color mode: colors are applied in order of the members,
 *     shifting by one with each step
 *   - otherwise: each step applies the next color
 */
export type LiveChaseColorSelection = 'random' | 'equal' | 'sequential'

/**
 * Controls how a {@link LiveChase} is combined with other controls:
 * - `merge`: the highest value of all controls wins
 * - `override`: the chase replaces the other controls on its active members
 *   (inactive members show the other controls)
 * - `swop`: the chase replaces the other controls on all fixtures,
 *   so only the chase is visible
 *
 * Only the look channels (all but pan/tilt) are overridden,
 * unless the chase's colors also set pan/tilt channels.
 */
export type LiveChaseMixing = 'merge' | 'override' | 'swop'

/**
 * A live chase steps through partially random states of one or more *colors*.
 *
 * The randomness saves the effort of having to program every single step, when all
 * that is needed is a certain color theme flashing at a certain speed.
 *
 * It is meant to be changed frequently throughout a live show.
 */
export interface LiveChase extends GlobalSpeedSync {
  /** The name of the chase. */
  name?: string

  /**
   * Turns the chase on and off.
   *
   * When turned off, the chase is **not** stopped automatically; when turned on again,
   * it will continue as before.
   */
  on: boolean

  /**
   * Starts and stops the chase.
   *
   * Starting the chase will automatically turn it on when off.
   *
   * When stopped, the chase will stay at the same state unless
   * - it is started again
   * - a {@link step} is made
   * - it is turned off, modified, and turned on again
   */
  stopped: boolean

  /** The members that the chase is applied to. */
  members: EntityMembers

  /**
   * The intensity of the chase (0-255).
   * Behaves like an additional master channel for all contained fixtures.
   *
   * This means that it will not fade any channels that do not depend on a fixture's
   * master channel.
   */
  value: number

  /**
   * The duration between two steps in seconds.
   *
   * Not used while synced to the global speed (see {@link GlobalSpeedSync}).
   */
  speed: number

  /**
   * Value or random definition between 0 and 1 that controls how many of the {@link members}
   * should be turned on for each step:
   * - 0: no fixtures are turned on
   * - 1: all fixtures are turned on
   */
  light: ValueOrRandom<number>

  /** The colors that make up this chase. */
  colors: ChaseColor[]

  /** Draft for new colors to apply. */
  colorsDraft?: ChaseColor[] | null

  /**
   * The fade speed in seconds.
   * For values greater than {@link speed}, the fading will never complete, but
   * switch to fading to the next step mid-fade.
   *
   * Not used while {@link fadeLockedToSpeed} is set.
   *
   * Defaults to 0.
   */
  fade?: number

  /**
   * Controls whether the fade time should be locked to the (effective) speed,
   * using the {@link fadeRatio}.
   *
   * This way, the fade time can be set to "half the speed", and stay in sync when
   * the speed is changed.
   */
  fadeLockedToSpeed?: boolean

  /**
   * The fade time as a fraction of the (effective) speed (0-1),
   * used while {@link fadeLockedToSpeed} is set.
   *
   * Falls back to the ratio of {@link fade} and {@link speed} if not set.
   */
  fadeRatio?: number

  /**
   * Single chase mode.
   *
   * When the chase is turned on or started, all other live chases in single mode
   * are stopped and turned off.
   */
  single?: boolean

  /**
   * Controls how the chase is combined with other controls.
   *
   * Defaults to `merge`.
   */
  mixing?: LiveChaseMixing

  /**
   * Burst mode - the chase is temporarily set to step very fast.
   *
   * In burst mode, {@link single} mode is ignored, i.e. other active chases are **not**
   * turned off.
   */
  burst?: boolean

  /**
   * Controls how the colors are applied to the active members for each step.
   *
   * Defaults to `random`.
   */
  colorMode?: 'random' | 'same-color' | 'same-state'

  /**
   * Controls how colors are chosen for each step.
   *
   * Defaults to `random`.
   */
  colorSelection?: LiveChaseColorSelection

  /**
   * Controls which members are selected for each step.
   *
   * Defaults to `random`.
   */
  order?: LiveChaseOrder

  /**
   * The direction in which the selection moves for ordered chases.
   *
   * Defaults to `forward`.
   */
  orderDirection?: LiveChaseOrderDirection

  /**
   * How far the selection moves with each step for ordered chases.
   *
   * Defaults to `member`.
   */
  orderAdvance?: LiveChaseOrderAdvance

  /**
   * How the selection behaves at the ends of the member list for ordered chases.
   *
   * Defaults to `wrap`.
   */
  orderEdges?: LiveChaseOrderEdges

  /**
   * Splits the members in half and mirrors the chase, so that each step selects pairs of
   * members at the same distance from the center.
   * For ordered chases, `forward` moves from the center to both ends, `backward` from both ends
   * to the center.
   */
  mirror?: boolean

  /**
   * Displays the widget in compact mode (on/off, start/stop, speed burst and opening the full view in a dialog).
   */
  compact?: boolean
}
