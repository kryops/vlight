const dynamicPages = [
  {
    id: '1',
    headline: 'Show',
    rows: [
      {
        headline: 'Controls',
        widgets: [
          { type: 'dmx-master' },
          { type: 'buttons', ids: ['1'] },
          { type: 'memory', id: '1' },
        ],
      },
      {
        headline: 'Multi Control',
        widgets: [
          {
            type: 'fixture-group',
            id: ['1'],
            combined: true,
            title: 'All Groups',
          },
          { type: 'memory', id: ['1'], combined: true, title: 'All Memories' },
        ],
      },
    ],
  },
]

module.exports = dynamicPages
