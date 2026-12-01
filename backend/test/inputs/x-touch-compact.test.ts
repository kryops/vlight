import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { InputControlEvent } from '@vlight/types'

import { xTouchCompactDriver } from '../../src/inputs/drivers/x-touch-compact'
import { InputDriverSession } from '../../src/inputs/drivers/types'

describe('inputs/drivers/x-touch-compact', () => {
  let sent: number[][]
  let events: Array<[string, InputControlEvent]>
  let session: InputDriverSession

  function createSession(midiChannel = 1) {
    sent = []
    events = []
    session = xTouchCompactDriver.createSession(
      message => sent.push(message),
      (controlId, event) => events.push([controlId, event]),
      { midiChannel }
    )
  }

  beforeEach(() => createSession())

  it('switches to standard mode and layer A', () => {
    expect(sent).toEqual([
      [0xb0, 127, 0],
      [0xc0, 0],
    ])
  })

  it('handles faders and touch', () => {
    session.handleMessage([0xb0, 1, 127])
    session.handleMessage([0xb0, 9, 0])
    session.handleMessage([0xb0, 103, 127])
    session.handleMessage([0xb0, 103, 0])
    expect(events).toEqual([
      ['fader-1', { type: 'fader', value: 1 }],
      ['fader-9', { type: 'fader', value: 0 }],
      ['fader-3', { type: 'touch', touched: true }],
      ['fader-3', { type: 'touch', touched: false }],
    ])
  })

  it('handles buttons and encoder pushes on any channel', () => {
    // upper top row, first button
    session.handleMessage([0x90, 16, 127])
    session.handleMessage([0x80, 16, 0])
    // lower row, last button (below the main fader)
    session.handleMessage([0x90, 48, 127])
    // right area, last button
    session.handleMessage([0x91, 54, 127])
    session.handleMessage([0x91, 54, 0])
    // encoder pushes
    session.handleMessage([0x90, 0, 127])
    session.handleMessage([0x90, 15, 127])
    expect(events).toEqual([
      ['button-1', { type: 'button', down: true }],
      ['button-1', { type: 'button', down: false }],
      ['button-33', { type: 'button', down: true }],
      ['button-39', { type: 'button', down: true }],
      ['button-39', { type: 'button', down: false }],
      ['encoder-1-push', { type: 'button', down: true }],
      ['encoder-16-push', { type: 'button', down: true }],
    ])
  })

  it('converts absolute encoder values into relative changes', () => {
    // first value: direction unknown
    session.handleMessage([0xb0, 10, 64])
    session.handleMessage([0xb0, 10, 66])
    session.handleMessage([0xb0, 10, 65])
    // at the boundaries
    session.handleMessage([0xb0, 25, 127])
    session.handleMessage([0xb0, 25, 127])
    expect(events).toEqual([
      ['encoder-1', { type: 'encoder', delta: 2 / 127 }],
      ['encoder-1', { type: 'encoder', delta: -1 / 127 }],
      ['encoder-16', { type: 'encoder', delta: 1 / 127 }],
      ['encoder-16', { type: 'encoder', delta: 1 / 127 }],
    ])
  })

  it('ignores unknown messages', () => {
    // pedal inputs
    session.handleMessage([0xb0, 26, 1])
    session.handleMessage([0xb0, 27, 127])
    session.handleMessage([0x90, 60, 127])
    session.handleMessage([0xe0, 0, 0])
    expect(events).toEqual([])
  })

  it('sends feedback', () => {
    sent = []
    session.setFeedback('fader-2', { type: 'value', value: 0.5 })
    session.setFeedback('encoder-3', { type: 'value', value: 0 })
    session.setFeedback('encoder-3', { type: 'value', value: 1 })
    session.setFeedback('button-1', {
      type: 'button',
      active: true,
      mapped: true,
    })
    session.setFeedback('button-39', {
      type: 'button',
      active: false,
      mapped: true,
    })
    // no LEDs
    session.setFeedback('encoder-3-push', {
      type: 'button',
      active: true,
      mapped: true,
    })
    expect(sent).toEqual([
      [0xb0, 2, 64],
      [0xb0, 28, 0],
      [0xb0, 28, 13],
      // LEDs are addressed by the button's note - 16, velocity 2 = on
      [0x90, 0, 2],
      [0x90, 38, 0],
    ])
  })

  it('sends on the configured MIDI channel', () => {
    createSession(2)
    session.setFeedback('fader-1', { type: 'value', value: 1 })
    session.setFeedback('button-2', {
      type: 'button',
      active: true,
      mapped: true,
    })
    expect(sent).toEqual([
      [0xb1, 127, 0],
      [0xc1, 0],
      [0xb1, 1, 127],
      [0x91, 1, 2],
    ])
  })
})
