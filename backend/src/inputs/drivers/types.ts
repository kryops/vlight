import { InputButtonColor, InputControlEvent } from '@vlight/types'

/**
 * Feedback to display on a control of an input device:
 * - `button`: LED state of a button
 * - `value`: position of a (motor) fader or value of an encoder (0-1)
 */
export type InputControlFeedback =
  | {
      type: 'button'

      /** Whether the button is active (pressed, or toggled on). */
      active: boolean

      /**
       * Whether the current state matches the state the button would set,
       * while it is not active.
       *
       * Defaults to `false`.
       */
      matching?: boolean

      /** Whether the button is mapped to anything. */
      mapped: boolean

      /**
       * Color to display while the button is inactive,
       * for devices with RGB LEDs.
       */
      color?: InputButtonColor
    }
  | { type: 'value'; value: number }

/** Connection of a driver to a single device. */
export interface InputDriverSession {
  /** Handles a raw message received from the device. */
  handleMessage: (message: number[]) => void

  /**
   * Displays the given feedback on a control, if supported.
   *
   * Drivers may collect the feedback until {@link flush} is called.
   */
  setFeedback: (controlId: string, feedback: InputControlFeedback) => void

  /**
   * Sends the feedback collected since the last call,
   * e.g. as a single message for all LEDs.
   */
  flush?: () => void

  /**
   * Restores the device's normal operation (e.g. leaves a special mode)
   * before the connection is closed. The device may already be gone.
   */
  close?: () => void
}

/** Device-specific options for a driver session. */
export interface InputDriverOptions {
  /** MIDI channel (1-16) the device receives feedback on. */
  midiChannel: number
}

/**
 * Driver for a certain input device type.
 *
 * Translates the device's raw messages into normalized control events,
 * and feedback into raw messages.
 */
export interface InputDriver {
  /**
   * Creates a session for a newly connected device,
   * sending any messages needed to initialize it.
   *
   * @param send sends a raw message to the device
   * @param emit reports a normalized event of a control
   */
  createSession: (
    send: (message: number[]) => void,
    emit: (controlId: string, event: InputControlEvent) => void,
    options: InputDriverOptions
  ) => InputDriverSession
}
