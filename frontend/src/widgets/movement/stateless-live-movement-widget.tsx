import { css } from '@linaria/core'
import { useState } from 'react'
import {
  defaultLiveMovementCenter,
  liveMovementChannels,
  liveMovementFaderQuadraticScale,
  liveMovementMaxSpeed,
  liveMovementMinSpeed,
} from '@vlight/controls'
import {
  FixtureOrder,
  IdType,
  LiveMovement,
  LiveMovementInvert,
  LiveMovementPattern,
  LiveMovementPosition,
} from '@vlight/types'

import {
  deleteLiveMovement,
  resetLiveMovement,
  setLiveMovementState,
} from '../../api'
import { Button } from '../../ui/buttons/button'
import {
  narrowWidgetTitleWidth,
  Widget,
  WidgetPassthrough,
} from '../../ui/containers/widget'
import { faderHotkeys } from '../../hooks/fader-hotkeys'
import { Fader } from '../../ui/controls/fader/fader'
import { widgetTitleControls } from '../../ui/css/widget-controls'
import {
  getStartStopToggleChange,
  startChange,
  StartStopButton,
} from '../start-stop-button'
import {
  CompactLiveControls,
  CompactViewButton,
  showLiveWidgetDialog,
} from '../compact/compact-live-controls'
import { getLiveMovementTitle } from '../../util/entities'
import { centeredText } from '../../ui/css/basic-styles'
import { faderContainer } from '../../ui/css/fader-container'
import { flexAuto, flexWrap } from '../../ui/css/flex'
import { FixtureListEditor } from '../../ui/forms/fixture-list-input'
import { Select, SelectEntry } from '../../ui/forms/select'
import { fixtureOrderEntries } from '../../ui/forms/fixture-order-entries'
import {
  iconCenter,
  iconDelete,
  iconGlobalSpeed,
  iconList,
  iconMovement,
  iconPositionPicker,
  iconPresets,
  iconRename,
  iconRevert,
} from '../../ui/icons'
import { buttonCancel, buttonOk, yesNo } from '../../ui/overlays/buttons'
import { useApiState } from '../../hooks/api'
import {
  getGlobalSpeedSyncToggleChange,
  SyncedSpeedFader,
} from '../speed/synced-speed-fader'
import {
  showDialog,
  showDialogWithReturnValue,
  showPromptDialog,
} from '../../ui/overlays/dialog'
import { baseline } from '../../ui/styles'
import { cx } from '../../util/styles'

import { LiveMovementPreview } from './live-movement-preview'
import { LiveMovementShapePresets } from './live-movement-shape-presets'
import { PositionPresets } from './position-presets'
import { removeReferencesFromActions } from '../../pages/config/entities/action-references'

const liveMovementSpeedRange = {
  min: liveMovementMinSpeed,
  max: liveMovementMaxSpeed,
}

const previewSize = 36 * 4

const container = css`
  padding-bottom: 0;
`

const settingsColumn = css`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: ${previewSize}px;
  margin: ${baseline(1.5)};
  flex: 0 0 auto;

  > select {
    flex: 0 0 auto;
    margin-bottom: ${baseline(1)};
  }
`

const patternEntries: SelectEntry<LiveMovementPattern>[] = [
  { value: 'circle', label: 'Circle' },
  { value: 'line', label: 'Line' },
  { value: 'sine', label: 'Sine' },
  { value: 'square', label: 'Square' },
  { value: 'eight', label: 'Eight' },
]

const orderEntries: SelectEntry<FixtureOrder>[] = fixtureOrderEntries.map(
  entry => ({ ...entry, label: `Order: ${entry.label}` })
)

const invertEntries: SelectEntry<LiveMovementInvert>[] = [
  { value: 'none', label: 'Invert: None' },
  { value: 'all', label: 'Invert: All' },
  { value: 'half', label: 'Invert: Half' },
  { value: 'alternate', label: 'Invert: Alternating' },
]

export interface EditLiveMovementMembersArgs {
  title: string
  members?: string[]
}

/** Shows a dialog to edit a live movement's members, which may only contain moving heads. */
export function showLiveMovementMembersDialog({
  title,
  members = [],
}: EditLiveMovementMembersArgs): Promise<string[] | undefined> {
  return showDialogWithReturnValue<string[]>(
    onChange => (
      <FixtureListEditor
        value={members}
        onChange={onChange}
        requiredChannels={liveMovementChannels}
        ordering
      />
    ),
    [buttonOk, buttonCancel],
    { title, showCloseButton: true, initialValue: members }
  )
}

/** Shows the full widget of a live movement in a dialog. */
export function showLiveMovementDialog(id: IdType): void {
  showLiveWidgetDialog('liveMovements', id, state => (
    <StatelessLiveMovementWidget
      id={id}
      state={state}
      title={getLiveMovementTitle(id, state)}
      inDialog
    />
  ))
}

export interface StatelessLiveMovementWidgetProps extends WidgetPassthrough {
  id: IdType
  state: LiveMovement
  title?: string

  /**
   * If set, state changes are passed to this callback instead of being sent
   * to the backend (e.g. to edit actions).
   *
   * Controls that cannot be expressed as state changes (e.g. return to center, delete)
   * are hidden, and the compact view is ignored.
   */
  onChange?: (newState: Partial<LiveMovement>) => void

  /** Set when displayed in a dialog: Always displays the full view. */
  inDialog?: boolean
}

/**
 * Stateless widget to display a live movement.
 */
export const StatelessLiveMovementWidget = ({
  id,
  state,
  title,
  onChange,
  inDialog,
  ...passThrough
}: StatelessLiveMovementWidgetProps) => {
  const update =
    onChange ??
    ((newState: Partial<LiveMovement>) =>
      setLiveMovementState(id, newState, true))

  const globalSpeed = useApiState('globalSpeed')
  // the dialog (opened from the compact view) has room for the presets
  const [showPresets, setShowPresets] = useState(!!inDialog)

  const onTitleClick = () => update({ on: !state.on })

  const toggleGlobalSpeed = () =>
    update(
      getGlobalSpeedSyncToggleChange(
        state.speed,
        state,
        globalSpeed,
        liveMovementSpeedRange
      )
    )

  const compact = !!state.compact && !onChange && !inDialog

  const toggleStartStop = () => update(getStartStopToggleChange(state))

  const start = () => update(startChange)

  const startStop = {
    started: !state.stopped,
    on: state.on,
    onToggle: toggleStartStop,
    onStart: start,
    hotkey: 'm',
    ignorePause: !!onChange,
  }

  const returnToCenter = () => resetLiveMovement(id)

  const changeCenter = (center: LiveMovementPosition) => update({ center })

  const resetCenter = () => changeCenter(defaultLiveMovementCenter)

  const resetRotationAndSpread = () =>
    update({ rotation: 0, rotationOffset: 0, spreadX: 0 })

  const editMembers = async () => {
    const result = await showLiveMovementMembersDialog({
      title: `Members for ${title ?? 'movement'}`,
      members: state.members,
    })
    if (result) update({ members: result })
  }

  const rename = async () => {
    const name = await showPromptDialog({
      title: 'Rename Movement',
      label: 'Name',
      initialValue: state.name,
    })
    if (name) update({ name })
  }

  const promptDelete = async () => {
    if (await showDialog(`Delete Movement "${title}"?`, yesNo)) {
      deleteLiveMovement(id)
      removeReferencesFromActions('live-movement', id)
    }
  }

  return (
    <Widget
      icon={iconMovement}
      titleMaxWidth={compact ? narrowWidgetTitleWidth : undefined}
      title={title}
      onTitleClick={onTitleClick}
      turnedOn={state.on}
      contentClassName={flexWrap}
      titleSide={
        <div className={widgetTitleControls}>
          {!onChange && (
            <Button
              icon={iconCenter}
              title="Return to center"
              transparent
              onDown={returnToCenter}
              hotkey="n"
            />
          )}
          {!compact && <StartStopButton {...startStop} />}
        </div>
      }
      {...passThrough}
    >
      {compact ? (
        <CompactLiveControls
          startStop={startStop}
          onOpen={() => showLiveMovementDialog(id)}
        />
      ) : (
        <div className={flexAuto}>
          <div className={cx(faderContainer, container)}>
            <div className={settingsColumn}>
              <Select
                aria-label="Pattern"
                entries={patternEntries}
                value={state.pattern}
                onChange={pattern => update({ pattern })}
              />
              <Select
                aria-label="Order"
                entries={orderEntries}
                value={state.order ?? 'members'}
                onChange={order => update({ order })}
              />
              <Select
                aria-label="Invert"
                entries={invertEntries}
                value={state.invert ?? 'none'}
                onChange={invert => update({ invert })}
              />
              <LiveMovementPreview
                movement={state}
                size={previewSize}
                onCenterChange={changeCenter}
                title={`Center: ${state.center.pan} / ${state.center.tilt} (touch to change)`}
              />
            </div>

            <Fader
              max={255}
              step={1}
              value={state.scaleX}
              onChange={scaleX => update({ scaleX })}
              hotkeys={faderHotkeys[0]}
              label="Scale X"
            />
            <Fader
              max={255}
              step={1}
              value={state.scaleY}
              onChange={scaleY => update({ scaleY })}
              hotkeys={faderHotkeys[1]}
              label="Scale Y"
            />
            <Fader
              max={180}
              step={1}
              value={state.rotation}
              onChange={rotation => update({ rotation })}
              hotkeys={faderHotkeys[2]}
              label="Rotate"
              subLabel={`${state.rotation}°`}
            />
            <Fader
              min={-90}
              max={90}
              step={1}
              value={state.rotationOffset ?? 0}
              onChange={rotationOffset => update({ rotationOffset })}
              hotkeys={faderHotkeys[3]}
              label="Rot. Offset"
              subLabel={`${state.rotationOffset ?? 0}°`}
            />
            <Fader
              min={-255}
              max={255}
              step={1}
              value={state.spreadX ?? 0}
              onChange={spreadX => update({ spreadX })}
              label="Spread X"
              subLabel={`${state.spreadX ?? 0}`}
            />
            <Fader
              max={50}
              step={1}
              value={state.offset * 100}
              onChange={offset => update({ offset: offset / 100 })}
              hotkeys={faderHotkeys[4]}
              label="Time Offset"
              subLabel={`${Math.round(state.offset * 100)}%`}
            />
            <SyncedSpeedFader
              {...liveMovementSpeedRange}
              quadraticScale={liveMovementFaderQuadraticScale}
              speed={state.speed}
              sync={state}
              onChange={update}
              hotkeys={faderHotkeys[5]}
            />
          </div>

          <div className={centeredText}>
            <Button
              icon={iconList}
              title="Members"
              transparent
              onClick={editMembers}
            />
            <Button
              icon={iconGlobalSpeed}
              title="Global speed"
              transparent
              active={!!state.globalSpeed}
              onClick={toggleGlobalSpeed}
            />
            <Button
              icon={iconPositionPicker}
              title={`Reset center to ${defaultLiveMovementCenter.pan} / ${defaultLiveMovementCenter.tilt}`}
              transparent
              onClick={resetCenter}
            />
            <Button
              icon={iconRevert}
              title="Reset rotation, rotation offset and spread to 0"
              transparent
              onClick={resetRotationAndSpread}
            />
            <Button
              icon={iconPresets}
              title="Presets"
              transparent
              active={showPresets}
              onClick={() => setShowPresets(!showPresets)}
            />
            {!onChange && (
              <>
                <CompactViewButton
                  compact={state.compact}
                  onChange={compact => update({ compact })}
                />
                <Button
                  icon={iconRename}
                  title="Rename"
                  transparent
                  onClick={rename}
                />
                <Button
                  icon={iconDelete}
                  title="Delete"
                  transparent
                  onClick={promptDelete}
                />
              </>
            )}
          </div>

          {showPresets && (
            <>
              <LiveMovementShapePresets movement={state} onChange={update} />
              <PositionPresets
                position={state.center}
                onChange={changeCenter}
              />
            </>
          )}
        </div>
      )}
    </Widget>
  )
}
