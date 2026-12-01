import { ApiButtonMessage } from '@vlight/types'
import { logger } from '@vlight/utils'

import { registerApiMessageHandler } from '../../services/api/registry'
import { broadcastToSockets } from '../../services/http/websocket'
import { masterDataMaps } from '../../services/masterdata'
import { howLong } from '../../util/time'
import { controlRegistry } from '../registry'

import { buttonStates } from './state'
import { createButtonHandler } from './handler'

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

function reload(reloadState?: boolean) {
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

  howLong(start, 'initButtons')
}
