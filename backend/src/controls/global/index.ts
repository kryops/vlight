import { ApiGlobalSpeedMessage, ApiPauseMessage } from '@vlight/types'
import { ensureBetween, logger } from '@vlight/utils'
import {
  defaultGlobalSpeed,
  globalSpeedMax,
  globalSpeedMin,
} from '@vlight/controls'

import { registerApiMessageHandler } from '../../services/api/registry'
import { getPersistedState } from '../../services/state'
import { controlRegistry } from '../registry'

/** Handler that is called when the global pause state changes. */
export type PauseHandler = (paused: boolean) => void

/** Handler that is called when the global speed changes. */
export type GlobalSpeedHandler = (globalSpeed: number) => void

let paused = false

let globalSpeed = defaultGlobalSpeed

/** Time of a global beat (in ms), set by tap sync. */
let globalBeatAnchor = Date.now()

const pauseHandlers: PauseHandler[] = []

const globalSpeedHandlers: GlobalSpeedHandler[] = []

const globalBeatHandlers: (() => void)[] = []

/**
 * Returns whether all continuously recomputing controls are globally paused.
 */
export function isPaused(): boolean {
  return paused
}

/**
 * Registers a handler that is called when the global pause state changes.
 */
export function registerPauseHandler(handler: PauseHandler): void {
  pauseHandlers.push(handler)
}

/**
 * Returns the global speed (duration of a beat in seconds).
 */
export function getGlobalSpeed(): number {
  return globalSpeed
}

/**
 * Returns the time of a global beat (in ms).
 *
 * The beats continue from there in the global speed.
 */
export function getGlobalBeatAnchor(): number {
  return globalBeatAnchor
}

/**
 * Sets the time of a global beat (in ms), e.g. the last tap of tap sync,
 * and notifies the global beat handlers.
 */
export function setGlobalBeatAnchor(time: number): void {
  globalBeatAnchor = time
  globalBeatHandlers.forEach(handler => handler())
}

/**
 * Registers a handler that is called when the global beat is aligned to a tap.
 */
export function registerGlobalBeatHandler(handler: () => void): void {
  globalBeatHandlers.push(handler)
}

/**
 * Registers a handler that is called when the global speed changes.
 */
export function registerGlobalSpeedHandler(handler: GlobalSpeedHandler): void {
  globalSpeedHandlers.push(handler)
}

function setPaused(newPaused: boolean): boolean {
  if (paused === newPaused) return false

  logger.debug(newPaused ? 'pausing' : 'resuming')

  paused = newPaused
  pauseHandlers.forEach(handler => handler(newPaused))

  return true
}

function setGlobalSpeed(newSpeed: number): boolean {
  const speed = ensureBetween(newSpeed, globalSpeedMax, globalSpeedMin)
  if (globalSpeed === speed) return false

  logger.debug('global speed', speed)

  // keep the phase of the current beat
  const now = Date.now()
  const phase = ((now - globalBeatAnchor) / 1000 / globalSpeed) % 1
  globalBeatAnchor = now - phase * speed * 1000

  globalSpeed = speed
  globalSpeedHandlers.forEach(handler => handler(speed))

  return true
}

function handlePauseApiMessage(message: ApiPauseMessage): boolean {
  return setPaused(message.paused)
}

function handleGlobalSpeedApiMessage(message: ApiGlobalSpeedMessage): boolean {
  const changed = setGlobalSpeed(message.speed)
  if (message.tapped) setGlobalBeatAnchor(Date.now())
  return changed
}

function reload(reloadState?: boolean) {
  if (!reloadState) return
  setPaused(getPersistedState().paused)
  setGlobalSpeed(getPersistedState().globalSpeed)
}

/**
 * Initializes the global pause and speed state.
 *
 * Must be called before initializing the other controls, as they depend on it.
 */
export function init(): void {
  paused = getPersistedState().paused
  globalSpeed = getPersistedState().globalSpeed

  controlRegistry.register({ reload })
  registerApiMessageHandler('pause', handlePauseApiMessage)
  registerApiMessageHandler('global-speed', handleGlobalSpeedApiMessage)
}
