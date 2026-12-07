import { registerTap } from '@vlight/controls'
import { useRef } from 'react'

/**
 * React Hook that computes the speed in seconds between calls to the event handler it returns.
 *
 * Calls the given callback with the new speed whenever it changes.
 */
export function useTapSync(cb: (speed: number) => any): () => void {
  const tapsRef = useRef<number[]>([])

  return () => {
    const { taps, speed } = registerTap(tapsRef.current, Date.now())
    tapsRef.current = taps
    if (speed) cb(speed)
  }
}
