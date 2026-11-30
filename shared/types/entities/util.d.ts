/** An entity ID. */
export type IdType = string

/** Base type for an entity that is persisted in the database. */
export interface DbEntity {
  id: IdType
}

export interface Dictionary<T> {
  [key: string]: T
}

/**
 * Definitions of members to group fixtures together in different ways.
 *
 * Accepts
 * - fixture IDs
 * - `all:foobar` -> maps all fixtures of the same definition
 *    (with this ID originally configured)
 * - `type:foobar` -> maps all fixtures of type `foobar`
 * - `group:foobar` -> maps all fixtures of group `foobar`
 * - `segments:<any of the above>` -> maps all segments of the fixtures separately
 *   (only supported by memories and live chases, only affects fixture types with segments)
 * - `foobar@2` -> maps a single segment of fixture `foobar` (1-based)
 *   (only supported by memories and live chases)
 */
export type EntityMembers = string[]

/**
 * Opt-in to use the global speed instead of a control's local speed.
 *
 * The local speed is kept to be restored when the sync is turned off.
 */
export interface GlobalSpeedSync {
  /** Use the global speed instead of the local one. */
  globalSpeed?: boolean

  /**
   * Factor the global speed is multiplied with (a power of 2, e.g. 1/4 or 8).
   *
   * Defaults to 1.
   */
  globalSpeedFactor?: number
}
