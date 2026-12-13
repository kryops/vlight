import { IdType, LiveChase } from '@vlight/types'
import { liveChaseMaxSpeed, liveChaseMinSpeed } from '@vlight/controls'

import { setGlobalSpeed, setLiveChaseState, setLiveChaseStep } from '../../api'
import {
  iconDoubleSpeed,
  iconHalfSpeed,
  iconSpeedBurst,
  iconStep,
  iconSync,
} from '../../ui/icons'
import { Button } from '../../ui/buttons/button'
import { useTapSync } from '../../hooks/speed'
import { widgetTitleControls } from '../../ui/css/widget-controls'
import {
  getStartStopToggleChange,
  startChange,
  StartStopButton,
} from '../start-stop-button'
import {
  getMultipliedSpeedChange,
  SyncedSpeedChange,
} from '../speed/synced-speed-fader'

import { getLiveChaseSpeedChange } from './utils'
import { useSpeedBurst } from './use-speed-burst'

export interface LiveChaseWidgetTopControlsProps {
  id: IdType
  state: LiveChase

  /** See `onChange` of the `StatelessLiveChaseWidget`. */
  onChange?: (newState: Partial<LiveChase>) => void

  /** If set, only displays the speed burst button. */
  compact?: boolean
}

/**
 * Component to render the top control buttons for a live chase
 */
export const LiveChaseWidgetTopControls = ({
  id,
  state,
  onChange,
  compact,
}: LiveChaseWidgetTopControlsProps) => {
  const update =
    onChange ??
    ((newState: Partial<LiveChase>) => setLiveChaseState(id, newState, true))

  const updateSpeed = (change: SyncedSpeedChange) =>
    update(getLiveChaseSpeedChange(state, change))

  const { startSpeedBurst, stopSpeedBurst } = useSpeedBurst(id, state)

  // When synced to the global speed, tapping syncs the global beat instead
  const tapSync = useTapSync(speed => {
    if (state.globalSpeed) setGlobalSpeed(speed, true)
    else if (onChange) updateSpeed({ speed })
    // aligns the steps to the tap
    else
      setLiveChaseState(
        id,
        getLiveChaseSpeedChange(state, { speed }),
        true,
        true
      )
  })

  const step = () => setLiveChaseStep(id)

  const speedRange = { min: liveChaseMinSpeed, max: liveChaseMaxSpeed }

  const doubleSpeed = () =>
    updateSpeed(getMultipliedSpeedChange(state.speed, state, 1 / 2, speedRange))

  const halfSpeed = () =>
    updateSpeed(getMultipliedSpeedChange(state.speed, state, 2, speedRange))

  const toggleStartStop = () => update(getStartStopToggleChange(state))

  const start = () => update(startChange)

  const speedBurstButton = (
    <Button
      icon={iconSpeedBurst}
      title="Speed burst"
      transparent
      onDown={startSpeedBurst}
      onUp={stopSpeedBurst}
      hotkey="x"
    />
  )

  if (compact) {
    return <div className={widgetTitleControls}>{speedBurstButton}</div>
  }

  return (
    <div className={widgetTitleControls}>
      {!onChange && (
        <>
          {speedBurstButton}
          <Button
            icon={iconStep}
            title="Step"
            transparent
            onDown={step}
            hotkey="c"
          />
        </>
      )}
      <Button
        icon={iconDoubleSpeed}
        title="Double speed"
        transparent
        onDown={doubleSpeed}
        hotkey="v"
      />
      <Button
        icon={iconHalfSpeed}
        title="Half speed"
        transparent
        onDown={halfSpeed}
        hotkey="b"
      />
      &nbsp;&nbsp;
      <Button
        icon={iconSync}
        title={state.globalSpeed ? 'Tap Sync (global speed)' : 'Tap Sync'}
        transparent
        onDown={tapSync}
        hotkey="n"
      />
      &nbsp;&nbsp;
      <StartStopButton
        started={!state.stopped}
        on={state.on}
        onToggle={toggleStartStop}
        onStart={start}
        hotkey="m"
        ignorePause={!!onChange}
      />
    </div>
  )
}
