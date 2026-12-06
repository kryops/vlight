import { InputDeviceTypeDefinition } from './types'
import { launchpadLayout } from './launchpad-layout'

/** Novation Launchpad Mini MK3 in programmer mode. */
export const launchpadMiniMk3: InputDeviceTypeDefinition = {
  name: 'Novation Launchpad Mini MK3',
  // the "MIDI" interface, not the "DAW" one; also matches the name truncated by ALSA
  defaultPort: 'LPMiniMK3 MI',
  layout: launchpadLayout(
    ['Up', 'Down', 'Left', 'Right', 'Session', 'Drums', 'Keys', 'User'],
    [
      'Scene 1',
      'Scene 2',
      'Scene 3',
      'Scene 4',
      'Scene 5',
      'Scene 6',
      'Scene 7',
      'Stop Solo Mute',
    ]
  ),
}
