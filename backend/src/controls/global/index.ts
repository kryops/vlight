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

const pauseHandlers: PauseHandler[] = []

const globalSpeedHandlers: GlobalSpeedHandler[] = []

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

  globalSpeed = speed
  globalSpeedHandlers.forEach(handler => handler(speed))

  return true
}

function handlePauseApiMessage(message: ApiPauseMessage): boolean {
  return setPaused(message.paused)
}

function handleGlobalSpeedApiMessage(message: ApiGlobalSpeedMessage): boolean {
  return setGlobalSpeed(message.speed)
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
