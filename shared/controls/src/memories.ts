import {
  MemoryState,
  MemoryScene,
  FixtureState,
  FixtureStateGradient,
  FixtureChannels,
  Fixture,
} from '@vlight/types'
import {
  ensureBetween,
  valueToFraction,
  fractionToValue,
  overflowBetween,
} from '@vlight/utils'

import { interpolateGradientPositions } from './gradient'
import { getOrderValue, isOrderedByCoords, orderFixtures } from './order'

export enum ScenePattern {
  Row = 'row',
  Alternate = 'alternate',
}

export function mergeMemoryStates(
  state1: MemoryState | undefined,
  state2: Partial<MemoryState>
): MemoryState {
  return {
    on: false,
    value: 255,
    forceMaster: false,
    ...state1,
    ...state2,
    initial: undefined, // reset initial state
  }
}

function getIsOrderedByCoords(scene: MemoryScene) {
  return isOrderedByCoords(scene.order)
}

function getMemorySceneFixtureOrder(
  scene: MemoryScene,
  memberFixtures: Fixture[]
): Fixture[] {
  return orderFixtures(memberFixtures, scene.order)
}

/**
 * Information about a group of members that share a state
 * and a gradient range:
 * - `row` pattern: each repeated block
 * - `alternate` pattern: all members of a state
 */
export interface MemorySceneStateInfo {
  /** Minimum coordinate of the group's fixtures (only for coordinate order). */
  min: number
  /** Maximum coordinate of the group's fixtures (only for coordinate order). */
  max: number
  /** Position of the first member of the group (see {@link getPatternPosition}). */
  firstForState: number
  /** Position of the last member of the group (see {@link getPatternPosition}). */
  lastForState: number
  orderedFixtures: Fixture[]
}

function getPositiveInteger(value: number | undefined): number {
  return Math.max(1, Math.floor(value ?? 1))
}

function getEffectivePattern(scene: MemoryScene): ScenePattern {
  // alternating with a single state is the same as a row without repetition
  return scene.pattern === ScenePattern.Alternate && scene.states.length > 1
    ? ScenePattern.Alternate
    : ScenePattern.Row
}

interface PatternPosition {
  stateIndex: number
  /** Index of the group within the scene's state info. */
  groupIndex: number
  /** Position within the group's `firstForState` / `lastForState` range. */
  position: number
}

/**
 * Returns the amount of groups, the members per group (row) or
 * the maximum members per state (alternate).
 */
function getPatternDimensions(scene: MemoryScene, numMembers: number) {
  const numStates = scene.states.length
  if (getEffectivePattern(scene) === ScenePattern.Alternate) {
    const alternateAfter = getPositiveInteger(scene.alternateAfter)
    return {
      numGroups: numStates,
      alternateAfter,
      // not reduced for states with less members, so gradients align between states
      maxMembersPerState:
        Math.ceil(numMembers / (numStates * alternateAfter)) * alternateAfter,
      membersPerGroup: 0,
    }
  }
  const numGroups = numStates * getPositiveInteger(scene.repeat)
  return {
    numGroups,
    alternateAfter: 1,
    maxMembersPerState: 0,
    membersPerGroup: Math.ceil(numMembers / numGroups),
  }
}

function getPatternPosition(
  scene: MemoryScene,
  index: number,
  dimensions: ReturnType<typeof getPatternDimensions>
): PatternPosition {
  const numStates = scene.states.length
  if (getEffectivePattern(scene) === ScenePattern.Alternate) {
    const { alternateAfter } = dimensions
    const run = Math.floor(index / alternateAfter)
    const stateIndex = run % numStates
    return {
      stateIndex,
      groupIndex: stateIndex,
      position:
        Math.floor(run / numStates) * alternateAfter + (index % alternateAfter),
    }
  }
  const groupIndex = Math.floor(index / dimensions.membersPerGroup)
  return { stateIndex: groupIndex % numStates, groupIndex, position: index }
}

export function getMemorySceneStateInfo(
  scene: MemoryScene,
  memberFixtures: Fixture[]
): MemorySceneStateInfo[] {
  const orderedFixtures = getMemorySceneFixtureOrder(scene, memberFixtures)
  const numMembers = orderedFixtures.length
  const numStates = scene.states.length

  if (!numStates) return []

  const isOrderedByCoords = getIsOrderedByCoords(scene)
  const dimensions = getPatternDimensions(scene, numMembers)
  const isAlternate = getEffectivePattern(scene) === ScenePattern.Alternate

  const getMinCoord = (fixtures: Fixture[]) =>
    isOrderedByCoords
      ? Math.min(...fixtures.map(it => getOrderValue(it, scene.order)))
      : 0

  const getMaxCoord = (fixtures: Fixture[]) =>
    isOrderedByCoords
      ? Math.max(...fixtures.map(it => getOrderValue(it, scene.order)))
      : 100

  return Array.from({ length: dimensions.numGroups })
    .fill(undefined)
    .map((_, groupIndex) => {
      if (isAlternate) {
        const groupFixtures = orderedFixtures.filter(
          (_, index) =>
            getPatternPosition(scene, index, dimensions).groupIndex ===
            groupIndex
        )
        return {
          min: getMinCoord(groupFixtures),
          max: getMaxCoord(groupFixtures),
          firstForState: 0,
          lastForState: dimensions.maxMembersPerState - 1,
          orderedFixtures,
        }
      }

      const { membersPerGroup } = dimensions
      const firstForState = groupIndex * membersPerGroup
      const lastForState = ensureBetween(
        firstForState + membersPerGroup - 1,
        0,
        numMembers - 1
      )
      const groupFixtures = orderedFixtures.slice(
        firstForState,
        lastForState + 1
      )
      return {
        min: getMinCoord(groupFixtures),
        max: getMaxCoord(groupFixtures),
        firstForState,
        lastForState,
        orderedFixtures,
      }
    })
}

interface MemoryFractionArgs {
  scene: MemoryScene
  memberIndex: number
  memberFixtures: Fixture[]
  stateInfo: MemorySceneStateInfo[]
  gradientOffset?: number
  gradientIgnoreFixtureOffset?: boolean
}

/**
 * Returns a tuple containing
 * - the index of the scene state to apply for the member with the given index
 * - the gradient fraction to apply
 *
 * Applies the scene's pattern.
 */
export function getStateIndexAndFractionFor({
  scene,
  memberIndex,
  memberFixtures,
  stateInfo,
  gradientOffset = 0,
  gradientIgnoreFixtureOffset = false,
}: MemoryFractionArgs): [number, number] {
  const fixture = memberFixtures[memberIndex] ?? {}
  const numMembers = memberFixtures.length
  const numStates = scene.states.length

  if (numStates === 0) return [0, 0]

  const isOrderedByCoords = getIsOrderedByCoords(scene)

  const finalIndex = !isOrderedByCoords
    ? memberIndex
    : stateInfo[0].orderedFixtures.indexOf(fixture)

  const { stateIndex, groupIndex, position } = getPatternPosition(
    scene,
    finalIndex,
    getPatternDimensions(scene, numMembers)
  )

  if (!stateInfo[groupIndex]) return [stateIndex, 0]

  const { min, max, firstForState, lastForState } = stateInfo[groupIndex]
  const fraction = gradientIgnoreFixtureOffset
    ? 0
    : isOrderedByCoords
      ? valueToFraction(getOrderValue(fixture, scene.order), min, max)
      : valueToFraction(position, firstForState, lastForState)

  return [stateIndex, overflowBetween(fraction + gradientOffset, 0, 1)]
}

function stateFromChannels(channels: FixtureChannels): FixtureState {
  return { on: true, channels }
}

function mergeChannels(
  channels1: FixtureChannels,
  channels2: FixtureChannels,
  fraction: number
): FixtureChannels {
  if (fraction <= 0) return channels1
  if (fraction >= 1) return channels2

  const keySet = new Set([...Object.keys(channels1), ...Object.keys(channels2)])

  return Array.from(keySet).reduce<FixtureChannels>((obj, key) => {
    const value1 = channels1[key] ?? 0
    const value2 = channels2[key] ?? 0
    obj[key] = Math.round(fractionToValue(fraction, value1, value2))
    return obj
  }, {})
}

/**
 * Computes the fixture state at a certain position (= fraction) of the given gradient.
 */
export function getFixtureStateForGradientFraction(
  givenGradient: FixtureStateGradient[],
  fraction: number
): FixtureState {
  const gradient = getFinalGradient(givenGradient)

  const firstState = stateFromChannels(gradient[0].channels)
  const lastState = stateFromChannels(gradient[gradient.length - 1].channels)

  if (fraction <= 0 || gradient.length === 1) return firstState
  if (fraction >= 1) return lastState

  const position = fraction * 100

  const gradientPositions = interpolateGradientPositions(
    gradient.map(entry => entry.position)
  )

  const nextIndex = gradientPositions.findIndex(
    entryPosition => entryPosition >= position
  )
  if (nextIndex === 0) return firstState
  if (nextIndex === -1) return lastState

  const nextPosition = gradientPositions[nextIndex]
  const nextChannels = gradient[nextIndex].channels
  if (nextPosition === position) return stateFromChannels(nextChannels)

  const prevIndex = nextIndex - 1
  const prevPosition = gradientPositions[prevIndex]
  const prevChannels = gradient[prevIndex].channels
  if (nextPosition === prevPosition) return stateFromChannels(prevChannels)

  const positionFraction = valueToFraction(position, prevPosition, nextPosition)

  return stateFromChannels(
    mergeChannels(prevChannels, nextChannels, positionFraction)
  )
}

/**
 * Returns the fixture state for the memory scene member with the given index.
 */
export function getFixtureStateForMemoryScene(
  args: MemoryFractionArgs
): FixtureState {
  const [stateIndex, fraction] = getStateIndexAndFractionFor(args)
  const stateOrGradient = args.scene.states[stateIndex] ?? {
    channels: {},
    on: false,
  }

  if (Array.isArray(stateOrGradient)) {
    return getFixtureStateForGradientFraction(stateOrGradient, fraction)
  } else {
    return stateOrGradient
  }
}

/**
 * If the given gradient is mirrored, returns a new gradient with the mirroring applied.
 */
export function getFinalGradient(
  gradient: FixtureStateGradient[]
): FixtureStateGradient[] {
  const mirrored = gradient.some(it => it.mirrored)
  if (!mirrored) return gradient

  const lastPosition = gradient[gradient.length - 1].position

  return [
    ...gradient.map(it => ({
      ...it,
      mirrored: false,
      position: it.position !== undefined ? it.position / 2 : undefined,
    })),
    ...gradient
      .slice(
        0,
        // we can take the last stop off if it is at the end
        lastPosition === undefined || lastPosition === 100 ? -1 : undefined
      )
      .reverse()
      .map(it => ({
        ...it,
        mirrored: false,
        position:
          it.position !== undefined ? 50 + (100 - it.position) / 2 : undefined,
      })),
  ]
}

/**
 * Default live memory gradient speed (in seconds).
 */
export const defaultLiveMemoryGradientSpeed = 30
