import {
  FaderTarget,
  FixtureState,
  GlobalSpeedSync,
  IdType,
  LiveChase,
  LiveMemory,
  LiveMovement,
  ValueOrRandom,
} from '@vlight/types'
import {
  defaultLiveMemoryGradientSpeed,
  getLiveChaseFadeRatio,
  globalSpeedFactorMaxExponent,
  globalSpeedFactorMinExponent,
  globalSpeedFaderQuadraticScale,
  globalSpeedMax,
  globalSpeedMin,
  liveChaseFaderQuadraticScale,
  liveChaseMaxSpeed,
  liveChaseMinSpeed,
  liveMemoryGradientFaderQuadraticScale,
  liveMemoryGradientMaxSpeed,
  liveMemoryGradientMinSpeed,
  liveMovementFaderQuadraticScale,
  liveMovementMaxSpeed,
  liveMovementMinSpeed,
  mapFixtureList,
} from '@vlight/controls'
import {
  assertNever,
  ensureBetween,
  fractionToValue,
  valueToFraction,
} from '@vlight/utils'

import { handleApiMessage } from '../services/api'
import { getDmxMaster } from '../services/universe'
import { getUniverseIndex } from '../services/universe/utils'
import { masterData, masterDataMaps } from '../services/masterdata'
import { channelUniverse } from '../controls/channels'
import { fixtureStates } from '../controls/fixtures'
import { fixtureGroupStates } from '../controls/fixture-groups'
import { liveMemories, memoryStates } from '../controls/memories'
import { liveChases } from '../controls/chases/live-chases'
import { liveMovements } from '../controls/movements/live-movements'
import { getGlobalSpeed } from '../controls/global'

/**
 * The scale of a fader, like in the UI:
 * The fader's bottom is `min`, its top is `max` (`min` may be larger than `max`).
 */
export interface FaderScale {
  min: number
  max: number
  quadraticScale?: number

  /** Rounds the value to the given step. */
  step?: number
}

const dmxScale: FaderScale = { min: 0, max: 255, step: 1 }

function toFraction(value: number, scale: FaderScale): number {
  return ensureBetween(
    valueToFraction(value, scale.min, scale.max, scale.quadraticScale),
    0,
    1
  )
}

function toValue(fraction: number, scale: FaderScale): number {
  const value = fractionToValue(
    ensureBetween(fraction, 0, 1),
    scale.min,
    scale.max,
    scale.quadraticScale
  )
  return scale.step ? Math.round(value / scale.step) * scale.step : value
}

/**
 * A speed controlled by a fader, which controls the factor of the global speed
 * if the entity is synced to it.
 */
interface SpeedProperty<T> {
  key: keyof T & string
  scale: FaderScale
  defaultValue?: number
}

/** Fader scale of the global speed factor (fast at the top, like the local speed). */
const globalSpeedFactorScale: FaderScale = {
  min: globalSpeedFactorMaxExponent,
  max: globalSpeedFactorMinExponent,
  step: 1,
}

function getSpeedFraction<T extends GlobalSpeedSync>(
  state: T,
  { key, scale, defaultValue }: SpeedProperty<T>
): number {
  if (state.globalSpeed) {
    return toFraction(
      Math.log2(state.globalSpeedFactor ?? 1),
      globalSpeedFactorScale
    )
  }
  return toFraction(
    (state[key] as number | undefined) ?? defaultValue ?? 0,
    scale
  )
}

function getSpeedChange<T extends GlobalSpeedSync>(
  state: T,
  fraction: number,
  { key, scale }: SpeedProperty<T>
): Partial<T> {
  if (state.globalSpeed) {
    return {
      globalSpeedFactor: 2 ** toValue(fraction, globalSpeedFactorScale),
    } as Partial<T>
  }
  return { [key]: toValue(fraction, scale) } as Partial<T>
}

const liveChaseSpeed: SpeedProperty<LiveChase> = {
  key: 'speed',
  scale: {
    min: liveChaseMinSpeed,
    max: liveChaseMaxSpeed,
    quadraticScale: liveChaseFaderQuadraticScale,
  },
}

const liveMovementSpeed: SpeedProperty<LiveMovement> = {
  key: 'speed',
  scale: {
    min: liveMovementMinSpeed,
    max: liveMovementMaxSpeed,
    quadraticScale: liveMovementFaderQuadraticScale,
  },
}

const liveMemoryGradientSpeed: SpeedProperty<LiveMemory> = {
  key: 'gradientSpeed',
  scale: {
    min: liveMemoryGradientMinSpeed,
    max: liveMemoryGradientMaxSpeed,
    quadraticScale: liveMemoryGradientFaderQuadraticScale,
  },
  defaultValue: defaultLiveMemoryGradientSpeed,
}

const liveChaseFadeScale: FaderScale = {
  min: liveChaseMinSpeed,
  max: 0,
  quadraticScale: liveChaseFaderQuadraticScale,
}

/** The fade ratio fader is displayed in percent from 100 (bottom) to 0 (top). */
const liveChaseFadeRatioScale: FaderScale = { min: 1, max: 0 }

const liveMovementScales: {
  [
    key in Exclude<
      Extract<FaderTarget, { type: 'live-movement' }>['property'],
      'speed'
    >
  ]: FaderScale
} = {
  scaleX: dmxScale,
  scaleY: dmxScale,
  rotation: { min: 0, max: 180, step: 1 },
  rotationOffset: { min: -90, max: 90, step: 1 },
  spreadX: { min: -255, max: 255, step: 1 },
  offset: { min: 0, max: 0.5, step: 0.01 },
}

const unitScale: FaderScale = { min: 0, max: 1 }

/** Returns a single number for a value that may be random. */
function getRepresentativeValue(value: ValueOrRandom<number>): number {
  if (typeof value === 'number') return value
  if (Array.isArray(value)) {
    return value.length
      ? value.reduce((sum, it) => sum + it, 0) / value.length
      : 0
  }
  return (value.from + value.to) / 2
}

function getFixtureIds(target: FaderTarget & { type: 'fixture' }): IdType[] {
  return mapFixtureList(target.members ?? [], { masterData, masterDataMaps })
}

/**
 * Returns the IDs of the target's entities, or an empty array for global targets.
 */
function getTargetIds(target: FaderTarget): IdType[] {
  switch (target.type) {
    case 'fixture':
      return getFixtureIds(target)
    case 'channel':
    case 'dmx-master':
    case 'global-speed':
      return []
    default:
      return target.ids ?? []
  }
}

/** Returns the first existing state of the given IDs. */
function getFirstState<T>(
  states: Map<IdType, T>,
  ids: IdType[]
): T | undefined {
  for (const id of ids) {
    const state = states.get(id)
    if (state) return state
  }
  return undefined
}

/**
 * Returns the current value of the given target as fader position (0-1),
 * or `undefined` if none of its entities exist.
 *
 * For multiple entities, the first existing one is used.
 */
export function getFaderTargetValue(target: FaderTarget): number | undefined {
  switch (target.type) {
    case 'channel': {
      const value = channelUniverse[getUniverseIndex(target.channel)]
      return value === undefined ? undefined : toFraction(value, dmxScale)
    }

    case 'dmx-master':
      return toFraction(getDmxMaster(), dmxScale)

    case 'global-speed':
      return toFraction(getGlobalSpeed(), {
        min: globalSpeedMin,
        max: globalSpeedMax,
        quadraticScale: globalSpeedFaderQuadraticScale,
      })

    case 'fixture':
    case 'fixture-group': {
      const states =
        target.type === 'fixture' ? fixtureStates : fixtureGroupStates
      const state = getFirstState(states, getTargetIds(target))
      if (!state) return undefined
      return toFraction(state.channels[target.channel] ?? 0, dmxScale)
    }

    case 'memory': {
      const state = getFirstState(memoryStates, target.ids ?? [])
      return state ? toFraction(state.value, dmxScale) : undefined
    }

    case 'live-memory': {
      const state = getFirstState(liveMemories, target.ids ?? [])
      if (!state) return undefined
      return target.property === 'gradientSpeed'
        ? getSpeedFraction(state, liveMemoryGradientSpeed)
        : toFraction(state.value, dmxScale)
    }

    case 'live-chase': {
      const state = getFirstState(liveChases, target.ids ?? [])
      if (!state) return undefined
      switch (target.property) {
        case 'value':
          return toFraction(state.value, dmxScale)
        case 'speed':
          return getSpeedFraction(state, liveChaseSpeed)
        case 'fade':
          return state.fadeLockedToSpeed
            ? toFraction(
                Math.min(getLiveChaseFadeRatio(state), 1),
                liveChaseFadeRatioScale
              )
            : toFraction(state.fade ?? 0, liveChaseFadeScale)
        case 'light':
          return toFraction(getRepresentativeValue(state.light), unitScale)
        default:
          return undefined
      }
    }

    case 'live-movement': {
      const state = getFirstState(liveMovements, target.ids ?? [])
      if (!state) return undefined
      if (target.property === 'speed') {
        return getSpeedFraction(state, liveMovementSpeed)
      }
      return toFraction(
        state[target.property] ?? 0,
        liveMovementScales[target.property]
      )
    }

    default:
      assertNever(target)
      return undefined
  }
}

/**
 * Returns the `on` change for an entity when coupling its on state to a value:
 * Any value above 0 turns it on, 0 turns it off.
 *
 * As this is only applied when the fader is moved, the entity can still be
 * turned on and off independently, e.g. in the UI.
 */
function getCoupledOnChange(
  coupleOn: boolean,
  value: number
): { on?: boolean } {
  if (!coupleOn) return {}
  return { on: value > 0 }
}

export interface SetFaderTargetValueOptions {
  /** See `InputFaderMapping.coupleOn`. */
  coupleOn?: boolean
}

/**
 * Sets the value of the given target from a fader position (0-1).
 *
 * The changes are routed through the API message handler,
 * so they are broadcast to all connected clients.
 */
export function setFaderTargetValue(
  target: FaderTarget,
  fraction: number,
  { coupleOn = false }: SetFaderTargetValueOptions = {}
): void {
  switch (target.type) {
    case 'channel':
      handleApiMessage({
        type: 'channels',
        channels: { [target.channel]: toValue(fraction, dmxScale) },
      })
      return

    case 'dmx-master':
      handleApiMessage({
        type: 'dmx-master',
        value: toValue(fraction, dmxScale),
      })
      return

    case 'global-speed':
      handleApiMessage({
        type: 'global-speed',
        speed: toValue(fraction, {
          min: globalSpeedMin,
          max: globalSpeedMax,
          quadraticScale: globalSpeedFaderQuadraticScale,
        }),
      })
      return

    case 'fixture':
    case 'fixture-group': {
      const states =
        target.type === 'fixture' ? fixtureStates : fixtureGroupStates
      const value = toValue(fraction, dmxScale)
      for (const id of getTargetIds(target)) {
        const state: FixtureState | undefined = states.get(id)
        if (!state) continue
        handleApiMessage({
          type: target.type,
          id,
          state: {
            channels: { [target.channel]: value },
            ...getCoupledOnChange(coupleOn, value),
          },
          merge: true,
        })
      }
      return
    }

    case 'memory': {
      const value = toValue(fraction, dmxScale)
      for (const id of target.ids ?? []) {
        const state = memoryStates.get(id)
        if (!state) continue
        handleApiMessage({
          type: 'memory',
          id,
          state: {
            value,
            ...getCoupledOnChange(coupleOn, value),
          },
          merge: true,
        })
      }
      return
    }

    case 'live-memory':
      for (const id of target.ids ?? []) {
        const state = liveMemories.get(id)
        if (!state) continue
        let change: Partial<LiveMemory>
        if (target.property === 'gradientSpeed') {
          change = getSpeedChange(state, fraction, liveMemoryGradientSpeed)
        } else {
          const value = toValue(fraction, dmxScale)
          change = {
            value,
            ...getCoupledOnChange(coupleOn, value),
          }
        }
        handleApiMessage({
          type: 'live-memory',
          id,
          state: change,
          merge: true,
        })
      }
      return

    case 'live-chase':
      for (const id of target.ids ?? []) {
        const state = liveChases.get(id)
        if (!state) continue
        handleApiMessage({
          type: 'live-chase',
          id,
          state: getLiveChaseChange(state, target.property, fraction, coupleOn),
          merge: true,
        })
      }
      return

    case 'live-movement':
      for (const id of target.ids ?? []) {
        const state = liveMovements.get(id)
        if (!state) continue
        const change: Partial<LiveMovement> =
          target.property === 'speed'
            ? getSpeedChange(state, fraction, liveMovementSpeed)
            : {
                [target.property]: toValue(
                  fraction,
                  liveMovementScales[target.property]
                ),
              }
        handleApiMessage({
          type: 'live-movement',
          id,
          state: change,
          merge: true,
        })
      }
      return

    default:
      assertNever(target)
  }
}

function getLiveChaseChange(
  state: LiveChase,
  property: Extract<FaderTarget, { type: 'live-chase' }>['property'],
  fraction: number,
  coupleOn: boolean
): Partial<LiveChase> {
  switch (property) {
    case 'value': {
      const value = toValue(fraction, dmxScale)
      return { value, ...getCoupledOnChange(coupleOn, value) }
    }
    case 'speed': {
      const change = getSpeedChange(state, fraction, liveChaseSpeed)
      // keep the fade ratio when the fade is locked to the speed (like in the UI)
      return state.fadeLockedToSpeed && state.fadeRatio === undefined
        ? { ...change, fadeRatio: getLiveChaseFadeRatio(state) }
        : change
    }
    case 'fade':
      return state.fadeLockedToSpeed
        ? { fadeRatio: toValue(fraction, liveChaseFadeRatioScale) }
        : { fade: toValue(fraction, liveChaseFadeScale) }
    case 'light':
      return { light: toValue(fraction, unitScale) }
    default:
      assertNever(property)
      return {}
  }
}
