const inputDevices = [
  {
    id: '1',
    type: 'x-touch-compact',
    mappings: {},
    name: 'X-Touch',
  },
  {
    id: '2',
    type: 'launchpad-mk2',
    mappings: {
      'pad-19': {
        type: 'tap-sync',
        target: {
          type: 'global-speed',
        },
      },
      'pad-29': {
        type: 'actions',
        down: [
          {
            type: 'global',
            control: 'half-speed',
          },
        ],
        up: [],
        label: 'Half',
      },
      'pad-39': {
        type: 'actions',
        down: [
          {
            type: 'global',
            control: 'double-speed',
          },
        ],
        up: [],
        label: 'Double',
      },
      'pad-49': {
        type: 'actions',
        down: [
          {
            type: 'global',
            control: 'toggle-pause',
            revert: true,
          },
        ],
        up: [],
        label: 'Pause',
      },
    },
    name: 'Launchpad',
  },
]

module.exports = inputDevices
