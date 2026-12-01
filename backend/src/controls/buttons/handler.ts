import {
  Action,
  IdType,
  ProgrammableButtonDownAction,
  ProgrammableButtonMode,
} from '@vlight/types'
import { logger } from '@vlight/utils'

import { applyAction, revertStateChanges, StateChange } from '../actions'

/**
 * The parts of a button that control its behavior,
 * shared by programmable buttons and button mappings of input devices.
 */
export interface ButtonBehavior {
  /** Defaults to `flash`. */
  mode?: ProgrammableButtonMode
  down: ProgrammableButtonDownAction[]
  up: Action[]
}

/** Executes the actions of buttons and keeps track of their active state. */
export interface ButtonHandler {
  /** Handles pressing (`down`) or releasing a button, depending on its mode. */
  handle: (id: IdType, button: ButtonBehavior, down: boolean) => void

  /** Returns whether the button is active. */
  isActive: (id: IdType) => boolean

  /** Forgets the state of the given button without reverting anything. */
  forget: (id: IdType) => void

  /** Forgets the state of all buttons without reverting anything. */
  clear: () => void

  /** Returns the IDs of all buttons that have any state. */
  getIds: () => IdType[]
}

/**
 * Creates a handler that executes the actions of buttons:
 * - `flash`: The down actions are executed when pressing the button,
 *   the up actions when releasing it.
 * - `toggle`: The down actions are executed when pressing the button,
 *   the up actions when pressing it a second time.
 *
 * Down actions flagged with `revert` are reverted when the button is deactivated.
 *
 * @param states the active states, which are kept up to date
 * @param onActiveChange called when the active state of a button changes
 */
export function createButtonHandler(
  states: Map<IdType, boolean>,
  onActiveChange: (id: IdType, active: boolean) => void
): ButtonHandler {
  /** Changes of the down actions of active buttons that are reverted when deactivated. */
  const pendingReverts = new Map<IdType, StateChange[]>()

  /** Buttons whose actions are currently executed, to prevent endless recursion. */
  const executingButtons = new Set<IdType>()

  function setActive(id: IdType, active: boolean) {
    if (!!states.get(id) === active) return
    if (active) states.set(id, true)
    else states.delete(id)
    onActiveChange(id, active)
  }

  function activate(id: IdType, button: ButtonBehavior) {
    // If the button is pressed again before being released (e.g. from multiple clients),
    // we keep the existing changes so the original state is restored in the end
    const changesToRevert = pendingReverts.get(id) ?? []

    for (const action of button.down) {
      const changes = applyAction(action)
      if (action.revert) changesToRevert.push(...changes)
    }

    if (changesToRevert.length) pendingReverts.set(id, changesToRevert)
    setActive(id, true)
  }

  function deactivate(id: IdType, button: ButtonBehavior) {
    const changesToRevert = pendingReverts.get(id)
    pendingReverts.delete(id)
    if (changesToRevert) revertStateChanges(changesToRevert)

    for (const action of button.up) {
      applyAction(action)
    }

    setActive(id, false)
  }

  function handleUnguarded(id: IdType, button: ButtonBehavior, down: boolean) {
    if ((button.mode ?? 'flash') === 'toggle') {
      if (!down) return
      if (states.get(id)) deactivate(id, button)
      else activate(id, button)
    } else if (down) {
      activate(id, button)
    } else {
      deactivate(id, button)
    }
  }

  return {
    handle: (id, button, down) => {
      if (executingButtons.has(id)) {
        logger.warn(
          'Button cannot be pressed or released by its own actions, skipping',
          id
        )
        return
      }

      executingButtons.add(id)
      try {
        handleUnguarded(id, button, down)
      } finally {
        executingButtons.delete(id)
      }
    },
    isActive: id => !!states.get(id),
    forget: id => {
      states.delete(id)
      pendingReverts.delete(id)
    },
    clear: () => {
      states.clear()
      pendingReverts.clear()
    },
    getIds: () => [...new Set([...states.keys(), ...pendingReverts.keys()])],
  }
}
