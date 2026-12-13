import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { InputControlEvent } from '@vlight/types'
import { getInputControlDefinitions } from '@vlight/controls'

import { launchpadMiniMk3Driver } from '../../src/inputs/drivers/launchpad-mini-mk3'
import { InputDriverSession } from '../../src/inputs/drivers/types'

const header = [0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d]

/** Returns a lighting SysEx message with the given colourspecs. */
function lighting(...colourSpecs: number[][]) {
  return [...header, 0x03, ...colourSpecs.flat(), 0xf7]
}

describe('inputs/drivers/launchpad-mini-mk3', () => {
  let sent: number[][]
  let events: Array<[string, InputControlEvent]>
  let session: InputDriverSession

  beforeEach(() => {
    sent = []
    events = []
    session = launchpadMiniMk3Driver.createSession(
      message => sent.push(message),
      (controlId, event) => events.push([controlId, event]),
      { midiChannel: 5 }
    )
  })

  it('switches to programmer mode and back to live mode', () => {
    expect(sent).toEqual([[...header, 0x0e, 1, 0xf7]])
    sent = []
    session.close?.()
    expect(sent).toEqual([[...header, 0x0e, 0, 0xf7]])
  })

  it('defines a control for each pad and button', () => {
    const ids = getInputControlDefinitions('launchpad-mini-mk3').map(
      control => control.id
    )
    expect(ids).toHaveLength(80)
    expect(ids).toContain('pad-11')
    expect(ids).toContain('pad-88')
    expect(ids).toContain('pad-91')
    expect(ids).toContain('pad-98')
    expect(ids).toContain('pad-19')
    expect(ids).toContain('pad-89')
    expect(ids).not.toContain('pad-99')
  })

  it('handles pads (notes) and buttons (CCs)', () => {
    // bottom left pad, note off as note on with velocity 0
    session.handleMessage([0x90, 11, 127])
    session.handleMessage([0x90, 11, 0])
    // upper right pad, real note off
    session.handleMessage([0x90, 88, 127])
    session.handleMessage([0x80, 88, 0])
    // top row
    session.handleMessage([0xb0, 91, 127])
    session.handleMessage([0xb0, 91, 0])
    // right column
    session.handleMessage([0xb0, 19, 127])
    session.handleMessage([0xb0, 89, 127])
    expect(events).toEqual([
      ['pad-11', { type: 'button', down: true }],
      ['pad-11', { type: 'button', down: false }],
      ['pad-88', { type: 'button', down: true }],
      ['pad-88', { type: 'button', down: false }],
      ['pad-91', { type: 'button', down: true }],
      ['pad-91', { type: 'button', down: false }],
      ['pad-19', { type: 'button', down: true }],
      ['pad-89', { type: 'button', down: true }],
    ])
  })

  it('ignores unknown messages', () => {
    // outside the grid
    session.handleMessage([0x90, 10, 127])
    session.handleMessage([0x90, 19, 127])
    session.handleMessage([0x90, 91, 127])
    // logo, CC within the grid
    session.handleMessage([0xb0, 99, 127])
    session.handleMessage([0xb0, 11, 127])
    // pressure
    session.handleMessage([0xa0, 11, 50])
    session.handleMessage([0xd0, 50])
    // SysEx
    session.handleMessage([...header, 0x0e, 1, 0xf7])
    expect(events).toEqual([])
  })

  it('sends feedback as lighting SysEx on flush', () => {
    sent = []
    const setFeedback = (
      controlId: string,
      feedback: Parameters<InputDriverSession['setFeedback']>[1]
    ) => {
      session.setFeedback(controlId, feedback)
      session.flush?.()
    }

    // unmapped: off
    setFeedback('pad-11', { type: 'button', active: false, mapped: false })
    // active with color: full brightness
    setFeedback('pad-11', {
      type: 'button',
      active: true,
      mapped: true,
      color: { r: 255, g: 0, b: 0 },
    })
    // inactive with color: dimmed RGB (0-127)
    setFeedback('pad-11', {
      type: 'button',
      active: false,
      mapped: true,
      color: { r: 255, g: 128, b: 0 },
    })
    // inactive without color: dim white
    setFeedback('pad-11', { type: 'button', active: false, mapped: true })
    // top row and right column
    setFeedback('pad-91', { type: 'button', active: true, mapped: true })
    setFeedback('pad-89', {
      type: 'button',
      active: false,
      mapped: true,
      color: { r: 0, g: 0, b: 255 },
    })
    // unknown controls and values
    setFeedback('pad-99', { type: 'button', active: true, mapped: true })
    setFeedback('fader-1', { type: 'value', value: 1 })
    expect(sent).toEqual([
      [...header, 0x03, 0x00, 11, 0, 0xf7],
      [...header, 0x03, 0x03, 11, 127, 0, 0, 0xf7],
      [...header, 0x03, 0x03, 11, 19, 10, 0, 0xf7],
      [...header, 0x03, 0x00, 11, 1, 0xf7],
      [...header, 0x03, 0x00, 91, 3, 0xf7],
      [...header, 0x03, 0x03, 89, 0, 0, 19, 0xf7],
    ])
  })

  it('batches the feedback into a single lighting message', () => {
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
    session.setFeedback('pad-19', {
      type: 'button',
      active: false,
      mapped: false,
    })
    // the last feedback of a control wins
    session.setFeedback('pad-11', {
      type: 'button',
      active: true,
      mapped: true,
      color: { r: 0, g: 0, b: 255 },
    })
    expect(sent).toEqual([])

    session.flush?.()
    expect(sent).toEqual([
      lighting([0x03, 11, 0, 0, 127], [0x03, 12, 127, 0, 0], [0x00, 19, 0]),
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
    expect(sent).toEqual([lighting([0x03, 11, 57, 29, 0], [0x00, 12, 2])])
  })
})
