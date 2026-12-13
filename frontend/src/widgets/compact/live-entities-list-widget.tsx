import { css } from '@linaria/core'
import { IdType, LiveChase, LiveMemory, LiveMovement } from '@vlight/types'
import { ReactElement } from 'react'

import {
  resetLiveMovement,
  setLiveChaseState,
  setLiveMemoryState,
  setLiveMovementState,
} from '../../api'
import { useApiState, useApiStateEntry } from '../../hooks/api'
import { Button } from '../../ui/buttons/button'
import { Clickable } from '../../ui/components/clickable'
import { Widget, WidgetPassthrough } from '../../ui/containers/widget'
import {
  iconCenter,
  iconChase,
  iconLiveMemory,
  iconMovement,
  iconOn,
  iconSpeedBurst,
} from '../../ui/icons'
import { Icon } from '../../ui/icons/icon'
import {
  baseline,
  errorShade,
  primaryShade,
  successShade,
} from '../../ui/styles'
import {
  getLiveChaseTitle,
  getLiveMemoryTitle,
  getLiveMovementTitle,
} from '../../util/entities'
import { cx } from '../../util/styles'
import { showLiveChaseDialog } from '../chase/stateless-live-chase-widget'
import { useSpeedBurst } from '../chase/use-speed-burst'
import { showLiveMemoryDialog } from '../memory/stateless-live-memory-widget'
import { showLiveMovementDialog } from '../movement/stateless-live-movement-widget'
import {
  getStartStopToggleChange,
  startChange,
  StartStopButton,
  StartStopButtonProps,
} from '../start-stop-button'

import { OpenFullViewButton } from './compact-live-controls'

const list = css`
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  align-items: center;
`

const row = css`
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
`

const row_on = css`
  background: ${primaryShade(3)};
`

const rowTitle = css`
  max-width: ${baseline(36)};
  padding: ${baseline(2)} ${baseline(1)};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`

const rowIndicator = css`
  margin-right: ${baseline(1)};
`

interface ListRowProps {
  title: string
  on: boolean
  onToggle: () => void

  /** Additional momentary action, e.g. speed burst. */
  action?: ReactElement

  /** If not set, no start/stop button is displayed. */
  startStop?: StartStopButtonProps

  onOpen: () => void
}

const ListRow = ({
  title,
  on,
  onToggle,
  action,
  startStop,
  onOpen,
}: ListRowProps) => (
  <div role="group" aria-label={title} className={cx(row, on && row_on)}>
    <Clickable
      onClick={onToggle}
      aria-pressed={on}
      className={rowTitle}
      title={title}
    >
      <Icon
        icon={iconOn}
        color={on ? successShade(0) : errorShade(0)}
        className={rowIndicator}
        inline
      />
      {title}
    </Clickable>
    <div>{action}</div>
    <div>{startStop && <StartStopButton {...startStop} />}</div>
    <OpenFullViewButton onOpen={onOpen} />
  </div>
)

const LiveChaseRow = ({ id, state }: { id: IdType; state: LiveChase }) => {
  const update = (change: Partial<LiveChase>) =>
    setLiveChaseState(id, change, true)
  const { startSpeedBurst, stopSpeedBurst } = useSpeedBurst(id, state)

  return (
    <ListRow
      title={getLiveChaseTitle(id, state)}
      on={state.on}
      onToggle={() => update({ on: !state.on })}
      action={
        <Button
          icon={iconSpeedBurst}
          title="Speed burst"
          transparent
          onDown={startSpeedBurst}
          onUp={stopSpeedBurst}
        />
      }
      startStop={{
        started: !state.stopped,
        on: state.on,
        onToggle: () => update(getStartStopToggleChange(state)),
        onStart: () => update(startChange),
      }}
      onOpen={() => showLiveChaseDialog(id)}
    />
  )
}

const LiveMovementRow = ({
  id,
  state,
}: {
  id: IdType
  state: LiveMovement
}) => {
  const update = (change: Partial<LiveMovement>) =>
    setLiveMovementState(id, change, true)

  return (
    <ListRow
      title={getLiveMovementTitle(id, state)}
      on={state.on}
      onToggle={() => update({ on: !state.on })}
      action={
        <Button
          icon={iconCenter}
          title="Return to center"
          transparent
          onDown={() => resetLiveMovement(id)}
        />
      }
      startStop={{
        started: !state.stopped,
        on: state.on,
        onToggle: () => update(getStartStopToggleChange(state)),
        onStart: () => update(startChange),
      }}
      onOpen={() => showLiveMovementDialog(id)}
    />
  )
}

const LiveMemoryRow = ({ id, state }: { id: IdType; state: LiveMemory }) => {
  const update = (change: Partial<LiveMemory>) =>
    setLiveMemoryState(id, change, true)
  const hasGradient = state.states.some(it => Array.isArray(it))

  return (
    <ListRow
      title={getLiveMemoryTitle(id, state)}
      on={state.on}
      onToggle={() => update({ on: !state.on })}
      startStop={
        hasGradient
          ? {
              started: !!state.gradientMovement,
              on: state.on,
              onToggle: () =>
                update({
                  gradientMovement: !state.gradientMovement,
                  on: state.on || !state.gradientMovement,
                }),
              onStart: () => update({ gradientMovement: true, on: true }),
              startTitle: 'Start movement',
              stopTitle: 'Stop movement',
            }
          : undefined
      }
      onOpen={() => showLiveMemoryDialog(id)}
    />
  )
}

const LiveChaseListRow = ({ id }: { id: IdType }) => {
  const state = useApiStateEntry('liveChases', id)
  return state ? <LiveChaseRow id={id} state={state} /> : null
}

const LiveMovementListRow = ({ id }: { id: IdType }) => {
  const state = useApiStateEntry('liveMovements', id)
  return state ? <LiveMovementRow id={id} state={state} /> : null
}

const LiveMemoryListRow = ({ id }: { id: IdType }) => {
  const state = useApiStateEntry('liveMemories', id)
  return state ? <LiveMemoryRow id={id} state={state} /> : null
}

export type LiveEntitiesListType =
  | 'live-chase'
  | 'live-memory'
  | 'live-movement'

const listTypes = {
  'live-chase': {
    icon: iconChase,
    stateKey: 'liveChases',
    titleSuffix: 'Live Chases',
    Row: LiveChaseListRow,
  },
  'live-memory': {
    icon: iconLiveMemory,
    stateKey: 'liveMemories',
    titleSuffix: 'Live Memories',
    Row: LiveMemoryListRow,
  },
  'live-movement': {
    icon: iconMovement,
    stateKey: 'liveMovements',
    titleSuffix: 'Movements',
    Row: LiveMovementListRow,
  },
} as const

export interface LiveEntitiesListWidgetProps extends WidgetPassthrough {
  type: LiveEntitiesListType
  ids: IdType[]

  /** Defaults to the number of entities. */
  title?: string
}

/**
 * Widget to display multiple live entities of the same type in a compact list.
 *
 * Each entry can be turned on/off and started/stopped,
 * and the full widget can be opened in a dialog.
 */
export const LiveEntitiesListWidget = ({
  type,
  ids,
  title,
  ...passThrough
}: LiveEntitiesListWidgetProps) => {
  const { icon, stateKey, titleSuffix, Row } = listTypes[type]
  const states = useApiState(stateKey)
  const existingIds = ids.filter(id => states[id])

  if (existingIds.length === 0) return null

  return (
    <Widget
      icon={icon}
      title={title || `${existingIds.length} ${titleSuffix}`}
      {...passThrough}
    >
      <div className={list}>
        {existingIds.map(id => (
          <Row key={id} id={id} />
        ))}
      </div>
    </Widget>
  )
}
