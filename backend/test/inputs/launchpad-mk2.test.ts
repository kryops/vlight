import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { InputControlEvent } from '@vlight/types'
import { getInputControlDefinitions } from '@vlight/controls'

import { launchpadMk2Driver } from '../../src/inputs/drivers/launchpad-mk2'
import { InputDriverSession } from '../../src/inputs/drivers/types'

const header = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x18]

describe('inputs/drivers/launchpad-mk2', () => {
  let sent: number[][]
  let events: Array<[string, InputControlEvent]>
  let session: InputDriverSession

  beforeEach(() => {
    sent = []
    events = []
    session = launchpadMk2Driver.createSession(
      message => sent.push(message),
      (controlId, event) => events.push([controlId, event]),
      { midiChannel: 5 }
    )
  })

  it('selects the session layout and clears all LEDs on close', () => {
    expect(sent).toEqual([[...header, 0x22, 0, 0xf7]])
    sent = []
    session.close?.()
    expect(sent).toEqual([[...header, 0x0e, 0, 0xf7]])
  })

  it('defines a control for each pad and button', () => {
    const ids = getInputControlDefinitions('launchpad-mk2').map(
      control => control.id
    )
    expect(ids).toHaveLength(80)
    expect(ids).toContain('pad-11')
    expect(ids).toContain('pad-88')
    expect(ids).toContain('pad-91')
    expect(ids).toContain('pad-98')
    expect(ids).toContain('pad-19')
    expect(ids).toContain('pad-89')
  })

  it('handles pads and the right column (notes) and the top row (CCs)', () => {
    // bottom left pad, note off as note on with velocity 0
    session.handleMessage([0x90, 11, 127])
    session.handleMessage([0x90, 11, 0])
    // upper right pad, real note off
    session.handleMessage([0x90, 88, 127])
    session.handleMessage([0x80, 88, 0])
    // right column
    session.handleMessage([0x90, 19, 127])
    session.handleMessage([0x90, 89, 127])
    // top row
    session.handleMessage([0xb0, 104, 127])
    session.handleMessage([0xb0, 104, 0])
    session.handleMessage([0xb0, 111, 127])
    expect(events).toEqual([
      ['pad-11', { type: 'button', down: true }],
      ['pad-11', { type: 'button', down: false }],
      ['pad-88', { type: 'button', down: true }],
      ['pad-88', { type: 'button', down: false }],
      ['pad-19', { type: 'button', down: true }],
      ['pad-89', { type: 'button', down: true }],
      ['pad-91', { type: 'button', down: true }],
      ['pad-91', { type: 'button', down: false }],
      ['pad-98', { type: 'button', down: true }],
    ])
  })

  it('ignores unknown messages', () => {
    session.handleMessage([0x90, 10, 127])
    session.handleMessage([0x90, 91, 127])
    session.handleMessage([0x90, 104, 127])
    session.handleMessage([0xb0, 91, 127])
    session.handleMessage([0xb0, 11, 127])
    session.handleMessage([0xb0, 112, 127])
    session.handleMessage([0xa0, 11, 50])
    session.handleMessage([0xd0, 50])
    session.handleMessage([...header, 0x22, 0, 0xf7])
    expect(events).toEqual([])
  })

  it('sends feedback as SysEx on flush', () => {
    sent = []
    const setFeedback = (
      controlId: string,
      feedback: Parameters<InputDriverSession['setFeedback']>[1]
    ) => {
      session.setFeedback(controlId, feedback)
      session.flush?.()
    }

    setFeedback('pad-11', { type: 'button', active: false, mapped: false })
    setFeedback('pad-11', {
      type: 'button',
      active: true,
      mapped: true,
      color: { r: 255, g: 0, b: 0 },
    })
    // inactive with color: dimmed RGB SysEx (0-63)
    setFeedback('pad-11', {
      type: 'button',
      active: false,
      mapped: true,
      color: { r: 255, g: 128, b: 0 },
    })
    setFeedback('pad-11', { type: 'button', active: false, mapped: true })
    // right column
    setFeedback('pad-19', { type: 'button', active: true, mapped: true })
    // top row: LED numbers 104-111
    setFeedback('pad-91', { type: 'button', active: true, mapped: true })
    setFeedback('pad-98', {
      type: 'button',
      active: false,
      mapped: true,
      color: { r: 0, g: 0, b: 255 },
    })
    // unknown controls and values
    setFeedback('pad-99', { type: 'button', active: true, mapped: true })
    setFeedback('fader-1', { type: 'value', value: 1 })
    expect(sent).toEqual([
      [...header, 0x0a, 11, 0, 0xf7],
      [...header, 0x0b, 11, 63, 0, 0, 0xf7],
      [...header, 0x0b, 11, 9, 5, 0, 0xf7],
      [...header, 0x0a, 11, 1, 0xf7],
      [...header, 0x0a, 19, 3, 0xf7],
      [...header, 0x0a, 104, 3, 0xf7],
      [...header, 0x0b, 111, 0, 0, 9, 0xf7],
    ])
  })

  it('batches the feedback into one palette and one RGB message', () => {
    sent = []
    session.setFeedback('pad-11', {
      type: 'button',
      active: true,
      mapped: true,
    })
    session.setFeedback('pad-12', {
      type: 'button',
      active: true,
      mapped: true,
      color: { r: 255, g: 0, b: 0 },
    })
    session.setFeedback('pad-91', {
      type: 'button',
      active: false,
      mapped: false,
    })
    session.setFeedback('pad-13', {
      type: 'button',
      active: true,
      mapped: true,
      color: { r: 0, g: 255, b: 0 },
    })
    // the last feedback of a control wins, even if it changes the type
    session.setFeedback('pad-12', {
      type: 'button',
      active: false,
      mapped: true,
    })
    session.setFeedback('pad-11', {
      type: 'button',
      active: true,
      mapped: true,
      color: { r: 0, g: 0, b: 255 },
    })
    expect(sent).toEqual([])

    session.flush?.()
    expect(sent).toEqual([
      [...header, 0x0a, 104, 0, 12, 1, 0xf7],
      [...header, 0x0b, 13, 0, 63, 0, 11, 0, 0, 63, 0xf7],
    ])

    // nothing pending
    sent = []
    session.flush?.()
    expect(sent).toEqual([])
  })

  it('discards pending feedback on close', () => {
    session.setFeedback('pad-11', {
      type: 'button',
      active: true,
      mapped: true,
    })
    sent = []
    session.close?.()
    session.flush?.()
    expect(sent).toEqual([[...header, 0x0e, 0, 0xf7]])
  })

  it('displays matching buttons at medium brightness', () => {
    sent = []
    session.setFeedback('pad-11', {
      type: 'button',
      active: false,
      matching: true,
      mapped: true,
      color: { r: 255, g: 128, b: 0 },
    })
    session.setFeedback('pad-12', {
      type: 'button',
      active: false,
      matching: true,
      mapped: true,
    })
    session.flush?.()
    expect(sent).toEqual([
      [...header, 0x0a, 12, 2, 0xf7],
      [...header, 0x0b, 11, 28, 14, 0, 0xf7],
    ])
  })
})
