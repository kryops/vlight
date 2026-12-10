import { ApiButtonMessage } from '@vlight/types'
import { logger } from '@vlight/utils'

import { registerApiMessageHandler } from '../../services/api/registry'
import { broadcastToSockets } from '../../services/http/websocket'
import { masterData, masterDataMaps } from '../../services/masterdata'
import { howLong } from '../../util/time'
import { controlRegistry } from '../registry'
import { buttonMatches } from '../actions/matching'

import { buttonMatchingStates, buttonStates } from './state'
import { createButtonHandler } from './handler'

/** How often to check whether the state matches the buttons' actions (in ms). */
const matchingInterval = 200

const buttonHandler = createButtonHandler(buttonStates, (id, active) =>
  broadcastToSockets({ type: 'button-state', id, active })
)

function handleApiMessage({ id, down }: ApiButtonMessage): boolean {
  const button = masterDataMaps.buttons.get(id)
  if (!button) {
    logger.warn('no button found for ID', id)
    return false
  }

  buttonHandler.handle(id, button, down)

  // the incoming message is not broadcast; state changes are broadcast separately
  return false
}

/** Updates and broadcasts which buttons match the current state. */
function updateMatchingStates() {
  for (const { id } of masterData.buttons) {
    const matching = buttonMatches(id)
    if (!!buttonMatchingStates.get(id) === matching) continue
    if (matching) buttonMatchingStates.set(id, true)
    else buttonMatchingStates.delete(id)
    broadcastToSockets({ type: 'button-matching', id, matching })
  }
}

function reload(reloadState?: boolean) {
  for (const id of buttonMatchingStates.keys()) {
    if (!masterDataMaps.buttons.has(id)) buttonMatchingStates.delete(id)
  }

  if (reloadState) {
    buttonHandler.clear()
    return
  }

  // master data changed: forget the state of deleted buttons
  for (const id of buttonHandler.getIds()) {
    if (!masterDataMaps.buttons.has(id)) buttonHandler.forget(id)
  }
}

export function init(): void {
  const start = Date.now()

  controlRegistry.register({ reload })
  registerApiMessageHandler('button', handleApiMessage)
  setInterval(updateMatchingStates, matchingInterval)

  howLong(start, 'initButtons')
}
