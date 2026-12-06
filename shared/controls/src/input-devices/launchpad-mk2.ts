import { InputDeviceTypeDefinition } from './types'
import { launchpadLayout } from './launchpad-layout'

/** Novation Launchpad MK2 in session layout. */
export const launchpadMk2: InputDeviceTypeDefinition = {
  name: 'Novation Launchpad MK2',
  defaultPort: 'Launchpad MK2',
  layout: launchpadLayout(
    ['Up', 'Down', 'Left', 'Right', 'Session', 'User 1', 'User 2', 'Mixer'],
    ['Volume', 'Pan', 'Send A', 'Send B', 'Stop', 'Mute', 'Solo', 'Record Arm']
  ),
}
