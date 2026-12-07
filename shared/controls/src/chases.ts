import {
  Dictionary,
  FixtureState,
  LiveChase,
  MasterDataMaps,
  MasterDataWithMaps,
} from '@vlight/types'
import {
  computeRandomChannels,
  computeRandomValue,
  ensureBetween,
  filterArrayRandomly,
  randomArrayIndex,
  shuffleArray,
} from '@vlight/utils'

import { getMemberFixture, mapFixtureMemberList } from './segments'
import { getOrderValue, isOrderedByCoords } from './order'

/**
 * The progress of a live chase, which is carried over from one step to the next.
 */
export interface LiveChaseProgress {
  /**
   * The start index of the selection window in the (oriented) slot list.
   * May be negative when the window enters at the start (`fill` edges).
   */
  offset: number

  /** The current direction of the selection window in `ping-pong` mode. */
  direction: 1 | -1

  /** The number of slots that were selected in this step. */
  count: number

  /** The number of steps since the chase was created. Used for sequential colors. */
  step: number
}

/** Result of {@link getLiveChaseFixtureStates}. */
export interface LiveChaseStepResult {
  fixtureStates: Dictionary<FixtureState>
  progress: LiveChaseProgress
}

/**
 * A group of members that are selected together:
 * a pair of members for mirrored chases (or the center member), otherwise a single member.
 */
type Slot = string[]

/**
 * Returns the number of members (or slots for mirrored chases) that are selected
 * for the given (non-random) light value.
 */
export function getLiveChaseActiveCount(
  memberCount: number,
  light: number
): number {
  return Math.round(memberCount * ensureBetween(light, 0, 1))
}

/**
 * Returns the (approximate, for an odd number of mirrored members) number of members
 * that are selected for the given (non-random) light value.
 */
export function getLiveChaseActiveMemberCount(
  memberCount: number,
  light: number,
  mirror = false
): number {
  if (!mirror) return getLiveChaseActiveCount(memberCount, light)
  const slotCount = Math.ceil(memberCount / 2)
  return Math.min(2 * getLiveChaseActiveCount(slotCount, light), memberCount)
}

function mod(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor
}

function isOrdered(liveChase: LiveChase) {
  return (liveChase.order ?? 'random') !== 'random'
}

/**
 * Returns the members in the order configured for the live chase.
 *
 * For random chases, the order of the member list is used.
 */
function getOrderedMembers(
  liveChase: LiveChase,
  members: string[],
  masterDataMaps: MasterDataMaps
): string[] {
  const order = liveChase.order ?? 'random'
  if (order === 'random' || !isOrderedByCoords(order)) return members

  return members
    .map(member => {
      const fixture = getMemberFixture(member, masterDataMaps)
      return {
        member,
        value: fixture ? getOrderValue(fixture, order) : 0,
      }
    })
    .sort((a, b) => a.value - b.value)
    .map(it => it.member)
}

/**
 * Returns the slots of the live chase in the configured order,
 * reversed for the `backward` direction.
 *
 * Mirrored slots start at the center, so `forward` moves from the center to both ends.
 */
function getOrientedSlots(
  liveChase: LiveChase,
  members: string[],
  masterDataMaps: MasterDataMaps
): Slot[] {
  const ordered = getOrderedMembers(liveChase, members, masterDataMaps)
  const count = ordered.length

  const slots: Slot[] = liveChase.mirror
    ? Array.from({ length: Math.ceil(count / 2) }, (_, index) => {
        const otherIndex = count - 1 - index
        return index === otherIndex
          ? [ordered[index]]
          : [ordered[index], ordered[otherIndex]]
      }).reverse()
    : ordered.map(member => [member])

  return isOrdered(liveChase) && liveChase.orderDirection === 'backward'
    ? slots.reverse()
    : slots
}

function isFillEdges(liveChase: LiveChase) {
  return (liveChase.orderEdges ?? 'wrap') !== 'wrap'
}

/**
 * Returns the number of slots the selection window moves with each step.
 *
 * @param lightCount the number of slots selected by the light value
 * @param previousCount the size of the previous selection window, if any
 */
function getStepSize(
  liveChase: LiveChase,
  lightCount: number,
  previousCount = lightCount
) {
  if (liveChase.orderAdvance !== 'selection') return 1
  // `fill-all` always selects all slots, so the light value controls the step size
  return Math.max(
    liveChase.orderEdges === 'fill-all' ? lightCount : previousCount,
    1
  )
}

/**
 * Returns the range of offsets for the selection window:
 * - `wrap` edges: the window stays inside the slots (wrapping around unless `ping-pong`)
 * - `fill`/`fill-all` edges: the window enters at the start, beginning with one step's worth
 *   of slots; it leaves at the end unless `ping-pong`
 */
function getOffsetRange(
  liveChase: LiveChase,
  slotCount: number,
  count: number,
  stepSize: number
): [min: number, max: number] {
  const min = isFillEdges(liveChase) ? Math.min(stepSize - count, 0) : 0
  const max =
    liveChase.orderDirection === 'ping-pong'
      ? Math.max(slotCount - count, 0)
      : slotCount - 1
  return [min, Math.max(min, max)]
}

function getNextProgress(
  liveChase: LiveChase,
  previous: LiveChaseProgress | undefined,
  slotCount: number,
  count: number,
  lightCount: number,
  advance: boolean
): LiveChaseProgress {
  const [min, max] = getOffsetRange(
    liveChase,
    slotCount,
    count,
    getStepSize(liveChase, lightCount)
  )

  if (!previous) return { offset: min, direction: 1, count, step: 0 }
  if (!advance) return { ...previous, count }

  const delta = getStepSize(liveChase, lightCount, previous.count)
  const step = previous.step + 1

  if (liveChase.orderDirection !== 'ping-pong') {
    if (!slotCount) return { offset: 0, direction: 1, count, step }

    if (!isFillEdges(liveChase)) {
      return {
        offset: mod(previous.offset + delta, slotCount),
        direction: 1,
        count,
        step,
      }
    }

    // The window always passes the position where it is completely inside,
    // and starts over after leaving at the end
    let offset = previous.offset + delta
    if (previous.offset < 0 && offset > 0) offset = 0
    if (offset > max || offset < min) offset = min
    return { offset, direction: 1, count, step }
  }

  // The window bounces back at both ends without wrapping around
  const offset = ensureBetween(previous.offset, min, max)
  let direction = previous.direction
  let nextOffset = offset + direction * delta

  if (nextOffset > max) {
    if (offset >= max) {
      direction = -1
      nextOffset = offset - delta
    } else {
      nextOffset = max
    }
  } else if (nextOffset < min) {
    if (offset <= min) {
      direction = 1
      nextOffset = offset + delta
    } else {
      nextOffset = min
    }
  }

  return {
    offset: ensureBetween(nextOffset, min, max),
    direction,
    count,
    step,
  }
}

/**
 * Returns the indices of the active slots for an ordered live chase.
 */
function getActiveSlotIndices(
  liveChase: LiveChase,
  slotCount: number,
  { offset, count }: LiveChaseProgress
): number[] {
  if (liveChase.orderDirection !== 'ping-pong' && !isFillEdges(liveChase)) {
    return Array.from({ length: count }, (_, index) =>
      mod(offset + index, slotCount)
    )
  }

  const start = Math.max(offset, 0)
  const end = Math.min(offset + count, slotCount)
  return Array.from({ length: Math.max(end - start, 0) }, (_, index) => {
    return start + index
  })
}

/**
 * Returns the color indices for each of the active slots for the
 * per-member (`random`) color mode.
 */
function getPerSlotColorIndices(
  liveChase: LiveChase,
  activeSlotIndices: number[],
  step: number
): number[] {
  const numColors = liveChase.colors.length

  switch (liveChase.colorSelection) {
    case 'equal': {
      const numActive = activeSlotIndices.length
      const perColor = Math.floor(numActive / numColors)
      const remainder = numActive % numColors
      const colorIndices = liveChase.colors.map((_, index) => index)
      const extraColors = shuffleArray(colorIndices).slice(0, remainder)
      return shuffleArray([
        ...colorIndices.flatMap(index => Array(perColor).fill(index)),
        ...extraColors,
      ])
    }

    case 'sequential':
      // The colors move along the slots with each step
      return activeSlotIndices.map(index => mod(index - step, numColors))

    default:
      return activeSlotIndices.map(() => randomArrayIndex(liveChase.colors))
  }
}

/**
 * Creates the fixture states for the next step of a live chase,
 * applying random values where applicable.
 *
 * @param previousProgress the progress of the previous step, if any
 * @param advance whether to advance to the next step (`false` recomputes the
 *   current step, e.g. after changes to the chase)
 */
export function getLiveChaseFixtureStates(
  liveChase: LiveChase,
  { masterData, masterDataMaps }: MasterDataWithMaps,
  previousProgress?: LiveChaseProgress,
  advance = true
): LiveChaseStepResult {
  const fixtureStates: Dictionary<FixtureState> = {}

  const members = mapFixtureMemberList(liveChase.members, {
    masterData,
    masterDataMaps,
  })
  const slots = getOrientedSlots(liveChase, members, masterDataMaps)
  const light = computeRandomValue(liveChase.light)
  const lightCount = getLiveChaseActiveCount(slots.length, light)
  const count =
    isOrdered(liveChase) && liveChase.orderEdges === 'fill-all'
      ? slots.length
      : lightCount

  const progress = getNextProgress(
    liveChase,
    previousProgress,
    slots.length,
    count,
    lightCount,
    advance
  )

  if (!liveChase.colors.length) return { fixtureStates, progress }

  const activeSlotIndices = isOrdered(liveChase)
    ? getActiveSlotIndices(liveChase, slots.length, progress)
    : filterArrayRandomly(
        slots.map((_, index) => index),
        light
      )

  const colorMode = liveChase.colorMode ?? 'random'

  if (colorMode === 'random') {
    const colorIndices = getPerSlotColorIndices(
      liveChase,
      activeSlotIndices,
      progress.step
    )
    activeSlotIndices.forEach((slotIndex, index) => {
      const channels = liveChase.colors[colorIndices[index]].channels
      // Mirrored members share the same color, but not necessarily the same state
      for (const member of slots[slotIndex]) {
        fixtureStates[member] = {
          on: true,
          channels: computeRandomChannels(channels),
        }
      }
    })
    return { fixtureStates, progress }
  }

  const defaultColor =
    liveChase.colors[
      liveChase.colorSelection === 'sequential'
        ? mod(progress.step, liveChase.colors.length)
        : randomArrayIndex(liveChase.colors)
    ]
  const defaultState = computeRandomChannels(defaultColor.channels)

  activeSlotIndices.forEach(slotIndex => {
    for (const member of slots[slotIndex]) {
      fixtureStates[member] = {
        on: true,
        channels:
          colorMode === 'same-state'
            ? defaultState
            : computeRandomChannels(defaultColor.channels),
      }
    }
  })

  return { fixtureStates, progress }
}
