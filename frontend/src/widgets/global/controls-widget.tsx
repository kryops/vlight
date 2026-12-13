import { css } from '@linaria/core'
import {
  getGlobalSpeedBpm,
  globalSpeedFaderQuadraticScale,
  globalSpeedMax,
  globalSpeedMin,
} from '@vlight/controls'
import { ensureBetween } from '@vlight/utils'

import { setGlobalSpeed, setPaused } from '../../api'
import { apiState } from '../../api/api-state'
import { ApiState } from '../../api/worker/processing'
import { useApiState, useApiStateSelector } from '../../hooks/api'
import { faderHotkeys } from '../../hooks/fader-hotkeys'
import { useTapSync } from '../../hooks/speed'
import {
  isAnyChannelOn,
  turnAllChannelsOff,
} from '../../pages/channels/channels-actions'
import {
  isAnyChaseOn,
  isAnyChaseRunning,
  stopAllChases,
  turnAllChasesOff,
} from '../../pages/chases/chases-actions'
import {
  isAnyFixtureGroupOn,
  turnAllFixtureGroupsOff,
} from '../../pages/fixture-groups/fixture-group-actions'
import {
  isAnyFixtureOn,
  turnAllFixturesOff,
} from '../../pages/fixtures/fixtures-actions'
import {
  isAnyMemoryOn,
  isAnyMemoryRunning,
  stopAllMemories,
  turnAllMemoriesOff,
} from '../../pages/memories/memories-actions'
import {
  isAnySequenceStarted,
  stopAllSequences,
} from '../../pages/sequences/sequences-actions'
import { Button } from '../../ui/buttons/button'
import { Widget, WidgetPassthrough } from '../../ui/containers/widget'
import { FaderWithContainer } from '../../ui/controls/fader/fader-with-container'
import { iconControl, iconDoubleSpeed, iconHalfSpeed } from '../../ui/icons'
import { baseline, primaryShade } from '../../ui/styles'

const buttonColumn = css`
  min-width: ${baseline(24)};
  margin-right: ${baseline(2)};
`

const separator = css`
  border-top: 1px solid ${primaryShade(2)};
  margin: ${baseline(2)} 0;
`

const speedButtons = css`
  display: flex;
  gap: ${baseline()};

  /* align with the block buttons above (whose margins collapse) */
  && > * {
    flex: 1 1 0;
    margin: 0 0 ${baseline()};
  }
`

export type ControlsWidgetProps = WidgetPassthrough

const allOffMapping: Array<[(apiState: ApiState) => boolean, () => void]> = [
  [isAnyChannelOn, turnAllChannelsOff],
  [isAnyFixtureOn, turnAllFixturesOff],
  [isAnyFixtureGroupOn, turnAllFixtureGroupsOff],
  [isAnyMemoryOn, turnAllMemoriesOff], // covers live memories
  [isAnyChaseOn, turnAllChasesOff],
]

const turnAllOff = () => {
  for (const [check, fn] of allOffMapping) {
    if (check(apiState)) fn()
  }
}

const stopAll = () => {
  stopAllChases()
  stopAllMemories()
  stopAllSequences()
}

const togglePaused = () => setPaused(!apiState.paused)

const changeGlobalSpeed = (speed: number, tapped?: boolean) =>
  setGlobalSpeed(ensureBetween(speed, globalSpeedMax, globalSpeedMin), tapped)

// relative to the server state
const doubleGlobalSpeed = () => changeGlobalSpeed(apiState.globalSpeed / 2)
const halfGlobalSpeed = () => changeGlobalSpeed(apiState.globalSpeed * 2)

export const ControlsWidget = ({ ...passThrough }: ControlsWidgetProps) => {
  const [isAnyOn, isAnyRunning] = useApiStateSelector(apiState => [
    allOffMapping.some(([check]) => check(apiState)),
    isAnyChaseRunning(apiState) ||
      isAnyMemoryRunning(apiState) ||
      isAnySequenceStarted(apiState),
  ])
  const paused = useApiState('paused')
  const globalSpeed = useApiState('globalSpeed')
  const tapSync = useTapSync(speed => changeGlobalSpeed(speed, true))

  return (
    <Widget title="Controls" icon={iconControl} {...passThrough}>
      <div className={buttonColumn}>
        <Button
          block
          onDown={turnAllOff}
          title="Turn all controls off"
          hotkey="m"
          disabled={!isAnyOn}
        >
          ALL OFF
        </Button>
        <Button
          block
          onDown={stopAll}
          title="Stop all chases and sequences"
          hotkey="n"
          disabled={!isAnyRunning}
        >
          STOP ALL
        </Button>
        <Button
          block
          onDown={togglePaused}
          title={
            paused
              ? 'Resume all live chases, memories, movements and sequences'
              : 'Pause all live chases, memories, movements and sequences'
          }
          hotkey="b"
          active={paused}
        >
          PAUSE
        </Button>

        <div className={separator} />

        <Button
          block
          onDown={tapSync}
          title="Tap Sync: Set the global speed by tapping repeatedly"
          hotkey="v"
        >
          TAP
        </Button>
        <div className={speedButtons}>
          <Button
            icon={iconDoubleSpeed}
            title="Double global speed"
            onDown={doubleGlobalSpeed}
            hotkey="c"
          />
          <Button
            icon={iconHalfSpeed}
            title="Half global speed"
            onDown={halfGlobalSpeed}
            hotkey="x"
          />
        </div>
      </div>
      <FaderWithContainer
        min={globalSpeedMin}
        max={globalSpeedMax}
        quadraticScale={globalSpeedFaderQuadraticScale}
        value={globalSpeed}
        onChange={changeGlobalSpeed}
        hotkeys={faderHotkeys[0]}
        label="Speed"
        subLabel={`${globalSpeed.toFixed(2)}s`}
        bottomLabel={`${getGlobalSpeedBpm(globalSpeed)} BPM`}
      />
    </Widget>
  )
}
