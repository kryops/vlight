import { IdType, LiveChase, ValueOrRandom } from '@vlight/types'
import { css } from '@linaria/core'
import { useMemo } from 'react'
import {
  getLiveChaseActiveMemberCount,
  getLiveChaseFade,
  getLiveChaseFadeRatio,
  getLiveChaseSpeed,
  liveChaseFaderQuadraticScale,
  liveChaseMaxSpeed,
  liveChaseMinSpeed,
  mapFixtureMemberList,
} from '@vlight/controls'
import { ensureBetween } from '@vlight/utils'

import { setLiveChaseState } from '../../api'
import {
  narrowWidgetTitleWidth,
  Widget,
  WidgetPassthrough,
} from '../../ui/containers/widget'
import { Fader } from '../../ui/controls/fader/fader'
import { faderContainer } from '../../ui/css/fader-container'
import { flexAuto, flexWrap } from '../../ui/css/flex'
import { iconChase, iconPercentage, iconTime } from '../../ui/icons'
import { ValueOrRandomFader } from '../../ui/controls/fader/value-or-random-fader'
import { FaderWithContainer } from '../../ui/controls/fader/fader-with-container'
import { useDeepEqualMemo } from '../../hooks/performance'
import { faderHotkeys } from '../../hooks/fader-hotkeys'
import { useApiState, useMasterDataAndMaps } from '../../hooks/api'
import { cx } from '../../util/styles'
import { getLiveChaseTitle } from '../../util/entities'
import {
  CompactLiveControls,
  showLiveWidgetDialog,
} from '../compact/compact-live-controls'
import { getStartStopToggleChange, startChange } from '../start-stop-button'
import {
  SyncedSpeedChange,
  SyncedSpeedFader,
} from '../speed/synced-speed-fader'

import { LiveChaseWidgetColorControls } from './live-chase-widget-color-controls'
import { getLiveChaseSpeedChange } from './utils'
import { LiveChaseWidgetTopControls } from './live-chase-widget-top-controls'
import { LiveChaseWidgetBottomControls } from './live-chase-widget-bottom-controls'

const container = css`
  padding-bottom: 0;
`

/** Shows the full widget of a live chase in a dialog. */
export function showLiveChaseDialog(id: IdType): void {
  showLiveWidgetDialog('liveChases', id, state => (
    <StatelessLiveChaseWidget
      id={id}
      state={state}
      title={getLiveChaseTitle(id, state)}
      inDialog
    />
  ))
}

export interface StatelessLiveChaseWidgetProps extends WidgetPassthrough {
  id: IdType
  state: LiveChase
  title?: string

  /**
   * If set, state changes are passed to this callback instead of being sent
   * to the backend (e.g. to edit actions).
   *
   * Controls that cannot be expressed as state changes (e.g. step, speed burst, delete)
   * are hidden, and the compact view is ignored.
   */
  onChange?: (newState: Partial<LiveChase>) => void

  /** Set when displayed in a dialog: Always displays the full view. */
  inDialog?: boolean
}

/**
 * Stateless widget to display a live chase.
 */
export const StatelessLiveChaseWidget = ({
  id,
  state,
  title,
  onChange,
  inDialog,
  ...passThrough
}: StatelessLiveChaseWidgetProps) => {
  const update =
    onChange ??
    ((newState: Partial<LiveChase>) => setLiveChaseState(id, newState, true))

  const globalSpeed = useApiState('globalSpeed')
  const effectiveSpeed = getLiveChaseSpeed(state, globalSpeed)
  const effectiveFade = getLiveChaseFade(state, globalSpeed)

  const changeSpeed = (change: SyncedSpeedChange) =>
    update(getLiveChaseSpeedChange(state, change))

  const changeValue = (value: number) => update({ value })

  const changeFadeTime = (value: number) =>
    update(
      state.fadeLockedToSpeed ? { fadeRatio: value / 100 } : { fade: value }
    )

  // keep the effective fade time when switching
  const toggleFadeLockedToSpeed = () =>
    update(
      state.fadeLockedToSpeed
        ? {
            fadeLockedToSpeed: false,
            fade: ensureBetween(effectiveFade, 0, liveChaseMinSpeed),
          }
        : {
            fadeLockedToSpeed: true,
            fadeRatio: Math.min((state.fade ?? 0) / effectiveSpeed, 1),
          }
    )

  const light = useDeepEqualMemo(state.light)

  const masterDataAndMaps = useMasterDataAndMaps()
  const memberCount = useMemo(
    () => mapFixtureMemberList(state.members, masterDataAndMaps).length,
    [state.members, masterDataAndMaps]
  )
  const lightSubLabel =
    typeof light === 'number'
      ? `${getLiveChaseActiveMemberCount(memberCount, light, state.mirror)}/${memberCount}`
      : undefined

  const changeLight = (light: ValueOrRandom<number>) => update({ light })

  const onTitleClick = () => update({ on: !state.on })

  const compact = !!state.compact && !onChange && !inDialog

  return (
    <Widget
      icon={iconChase}
      title={title}
      onTitleClick={onTitleClick}
      turnedOn={state.on}
      titleMaxWidth={narrowWidgetTitleWidth}
      contentClassName={flexWrap}
      titleSide={
        <LiveChaseWidgetTopControls
          id={id}
          state={state}
          onChange={onChange}
          compact={compact}
        />
      }
      {...passThrough}
    >
      {compact ? (
        <CompactLiveControls
          startStop={{
            started: !state.stopped,
            on: state.on,
            onToggle: () => update(getStartStopToggleChange(state)),
            onStart: () => update(startChange),
            hotkey: 'm',
          }}
          onOpen={() => showLiveChaseDialog(id)}
        />
      ) : (
        <div className={flexAuto}>
          <div className={cx(faderContainer, container)}>
            <LiveChaseWidgetColorControls
              id={id}
              state={state}
              onChange={onChange}
            />

            <Fader
              max={255}
              step={1}
              value={state.value ?? 0}
              onChange={changeValue}
              hotkeys={faderHotkeys[0]}
              label="Value"
            />
            <SyncedSpeedFader
              min={liveChaseMinSpeed}
              max={liveChaseMaxSpeed}
              quadraticScale={liveChaseFaderQuadraticScale}
              speed={state.speed}
              sync={state}
              onChange={changeSpeed}
              hotkeys={faderHotkeys[1]}
              showToggle
            />
            <FaderWithContainer
              min={state.fadeLockedToSpeed ? 100 : liveChaseMinSpeed}
              max={0}
              quadraticScale={
                state.fadeLockedToSpeed
                  ? undefined
                  : liveChaseFaderQuadraticScale
              }
              value={
                state.fadeLockedToSpeed
                  ? Math.min(getLiveChaseFadeRatio(state), 1) * 100
                  : (state.fade ?? 0)
              }
              onChange={changeFadeTime}
              hotkeys={faderHotkeys[2]}
              label="Fade"
              subLabel={
                effectiveFade ? `${effectiveFade.toFixed(2)}s` : 'Instant'
              }
              bottomIcon={state.fadeLockedToSpeed ? iconPercentage : iconTime}
              bottomIconTitle={
                state.fadeLockedToSpeed
                  ? 'Fade relative to speed (click for absolute)'
                  : 'Absolute fade time (click for relative to speed)'
              }
              onBottomIconClick={toggleFadeLockedToSpeed}
            />
            <ValueOrRandomFader
              min={0}
              max={1}
              value={light}
              onChange={changeLight}
              hotkeys={faderHotkeys[3]}
              label="Light"
              subLabel={lightSubLabel}
            />
          </div>

          <LiveChaseWidgetBottomControls
            id={id}
            state={state}
            title={title}
            onChange={onChange}
          />
        </div>
      )}
    </Widget>
  )
}
