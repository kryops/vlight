import { IdType, LiveMemory, MemoryScene } from '@vlight/types'
import { css } from '@linaria/core'
import { useMemo } from 'react'
import {
  defaultLiveMemoryGradientSpeed,
  liveMemoryGradientFaderQuadraticScale,
  liveMemoryGradientMaxSpeed,
  liveMemoryGradientMinSpeed,
} from '@vlight/controls'

import { deleteLiveMemory, setLiveMemoryState } from '../../api'
import { MemorySceneEditor } from '../../pages/config/entities/editors/memory-scene-editor'
import {
  narrowWidgetTitleWidth,
  Widget,
  WidgetPassthrough,
} from '../../ui/containers/widget'
import { faderHotkeys } from '../../hooks/fader-hotkeys'
import { Fader } from '../../ui/controls/fader/fader'
import { flexWrap } from '../../ui/css/flex'
import { baseline } from '../../ui/styles'
import { cx } from '../../util/styles'
import { useApiState } from '../../hooks/api'
import { Button } from '../../ui/buttons/button'
import {
  iconConfig,
  iconDelete,
  iconList,
  iconLiveMemory,
} from '../../ui/icons'
import {
  showDialog,
  showDialogWithReturnValue,
  showPromptDialog,
} from '../../ui/overlays/dialog'
import { buttonCancel, buttonOk, yesNo } from '../../ui/overlays/buttons'
import { useDeepEqualMemo } from '../../hooks/performance'
import { FixtureListEditor } from '../../ui/forms/fixture-list-input'
import { CheckboxLabel } from '../../ui/forms/checkbox'
import { widgetTitleControls } from '../../ui/css/widget-controls'
import { StartStopButton } from '../start-stop-button'
import {
  CompactLiveControls,
  CompactViewButton,
  showLiveWidgetDialog,
} from '../compact/compact-live-controls'
import { getLiveMemoryTitle } from '../../util/entities'
import {
  getGlobalSpeedSyncToggleChange,
  SyncedSpeedChange,
  SyncedSpeedFader,
} from '../speed/synced-speed-fader'

import { MemoryPreview } from './memory-preview'
import { removeReferencesFromActions } from '../../pages/config/entities/action-references'

const leftColumn = css`
  flex: 1 1 auto;
  padding-right: ${baseline(2)};
  margin-bottom: ${baseline(2)};

  > * {
    margin-bottom: ${baseline(2)};
  }
`

const checkboxes = css`
  > * {
    display: block;
  }
`

const rightColumn = css`
  align-items: flex-start;
`

const fader = css`
  margin: 0 ${baseline(2)};
`

/** Range of the gradient speed fader (in seconds). */
const gradientSpeedRange = {
  min: liveMemoryGradientMinSpeed,
  max: liveMemoryGradientMaxSpeed,
}

export interface EditLiveMemoryArgs {
  name?: string
  members?: string[]
}

export interface EditLiveMemoryResult {
  name: string
  members: string[]
}

export async function editLiveMemory(
  args?: EditLiveMemoryArgs
): Promise<EditLiveMemoryResult | null> {
  let members: string[] = args?.members ?? []

  const name = await showPromptDialog({
    title: args ? 'Edit Live Memory' : 'Add Live Memory',
    label: 'Name',
    initialValue: args?.name,
    additionalContent: (
      <>
        <br />
        <FixtureListEditor
          value={members}
          onChange={newValue => (members = newValue)}
          ordering
          compact
          segments
        />
      </>
    ),
  })

  return name !== undefined ? { name, members } : null
}

/** Shows the full widget of a live memory in a dialog. */
export function showLiveMemoryDialog(id: IdType): void {
  showLiveWidgetDialog('liveMemories', id, state => (
    <StatelessLiveMemoryWidget
      id={id}
      state={state}
      title={getLiveMemoryTitle(id, state)}
      inDialog
    />
  ))
}

export interface StatelessLiveMemoryWidgetProps extends WidgetPassthrough {
  id: IdType
  state: LiveMemory
  title?: string

  /**
   * If set, state changes are passed to this callback instead of being sent
   * to the backend (e.g. to edit actions).
   *
   * Controls that cannot be expressed as state changes (e.g. delete) are hidden,
   * and the edit button only edits the members.
   * The compact view is ignored.
   */
  onChange?: (newState: Partial<LiveMemory>) => void

  /** Set when displayed in a dialog: Always displays the full view. */
  inDialog?: boolean
}

/**
 * Stateless widget to display a live memory.
 */
export const StatelessLiveMemoryWidget = ({
  id,
  state,
  title,
  onChange,
  inDialog,
  ...passThrough
}: StatelessLiveMemoryWidgetProps) => {
  const update =
    onChange ??
    ((newState: Partial<LiveMemory>) => setLiveMemoryState(id, newState, true))

  const {
    on: _on,
    value: _value,
    gradientSpeed = defaultLiveMemoryGradientSpeed,
    gradientMovement,
    gradientMovementInverted,
    gradientIgnoreFixtureOffset,
    override,
    globalSpeed: syncedToGlobalSpeed,
    globalSpeedFactor,
    compact: compactState,
    ...rawScene
  } = state
  const sync = { globalSpeed: syncedToGlobalSpeed, globalSpeedFactor }
  const globalSpeed = useApiState('globalSpeed')
  const scene = useDeepEqualMemo(rawScene)
  const scenes = useMemo(() => [scene], [scene])

  const hasGradient = scene.states.some(state => Array.isArray(state))

  const compact = !!compactState && !onChange && !inDialog

  const changeScene = (newState: MemoryScene) => update(newState)

  const changeValue = (value: number) => update({ value })

  const changeGradientSpeed = ({ speed, ...change }: SyncedSpeedChange) =>
    update({ ...change, ...(speed !== undefined && { gradientSpeed: speed }) })

  const toggleGlobalSpeed = () =>
    changeGradientSpeed(
      getGlobalSpeedSyncToggleChange(
        gradientSpeed,
        sync,
        globalSpeed,
        gradientSpeedRange
      )
    )

  const toggleOn = () => update({ on: !state.on })

  const toggleMovement = () =>
    update({
      gradientMovement: !state.gradientMovement,
      on: state.on || !state.gradientMovement,
    })

  const startMovement = () => update({ gradientMovement: true, on: true })

  const startStop = hasGradient
    ? {
        started: !!gradientMovement,
        on: state.on,
        onToggle: toggleMovement,
        onStart: startMovement,
        startTitle: 'Start movement',
        stopTitle: 'Stop movement',
        hotkey: 'm',
        ignorePause: !!onChange,
      }
    : undefined

  const toggleInverted = () =>
    update({ gradientMovementInverted: !state.gradientMovementInverted })

  const toggleOverride = () => update({ override: !state.override })

  const toggleIgnoreOffset = () =>
    update({ gradientIgnoreFixtureOffset: !state.gradientIgnoreFixtureOffset })

  const edit = async () => {
    if (onChange) {
      const members = await showDialogWithReturnValue<string[]>(
        onMembersChange => (
          <FixtureListEditor
            value={scene.members}
            onChange={onMembersChange}
            ordering
            segments
          />
        ),
        [buttonOk, buttonCancel],
        { title: 'Members', showCloseButton: true }
      )
      if (members) update({ members })
      return
    }

    const result = await editLiveMemory({
      name: state.name,
      members: scene.members,
    })
    if (result) update(result)
  }

  const promptDelete = async () => {
    if (await showDialog(`Delete Live Memory "${title}"?`, yesNo)) {
      deleteLiveMemory(id)
      removeReferencesFromActions('live-memory', id)
    }
  }

  const showPreview = () => {
    void showDialog(<MemoryPreview scenes={scenes} />, undefined, {
      showCloseButton: true,
      closeOnBackDrop: true,
      title: `Live Memory ${state.name}`,
    })
  }

  return (
    <Widget
      icon={iconLiveMemory}
      titleMaxWidth={compact ? narrowWidgetTitleWidth : undefined}
      title={title}
      onTitleClick={toggleOn}
      turnedOn={state.on}
      contentClassName={flexWrap}
      {...passThrough}
      titleSide={
        compact ? undefined : (
          <div className={widgetTitleControls}>
            <Button
              icon={onChange ? iconList : iconConfig}
              title={onChange ? 'Members' : 'Edit'}
              transparent
              onClick={edit}
            />
            {!onChange && (
              <CompactViewButton
                compact={compactState}
                onChange={newCompact => update({ compact: newCompact })}
              />
            )}
            {!onChange && (
              <Button
                icon={iconDelete}
                title="Delete"
                transparent
                onClick={promptDelete}
              />
            )}
            {startStop && <StartStopButton {...startStop} />}
          </div>
        )
      }
    >
      {compact ? (
        <CompactLiveControls
          startStop={startStop}
          onOpen={() => showLiveMemoryDialog(id)}
        />
      ) : (
        <>
          <div className={leftColumn}>
            <MemorySceneEditor
              scene={scene}
              onChange={changeScene}
              hideFixtureList
              compact
            />
            <Button block onClick={showPreview}>
              Preview
            </Button>

            <div className={checkboxes}>
              <CheckboxLabel
                value={override}
                onChange={toggleOverride}
                title="Replaces other controls on the members instead of merging with them (highest value wins)"
              >
                Override
              </CheckboxLabel>

              {hasGradient && (
                <>
                  <CheckboxLabel
                    value={gradientMovementInverted}
                    onChange={toggleInverted}
                    title="Changes the direction of gradient movement"
                  >
                    Move inverted
                  </CheckboxLabel>
                  <CheckboxLabel
                    value={gradientIgnoreFixtureOffset}
                    onChange={toggleIgnoreOffset}
                    title="Applies the same gradient offset to all members"
                  >
                    Same offset
                  </CheckboxLabel>
                  <CheckboxLabel
                    value={syncedToGlobalSpeed}
                    onChange={toggleGlobalSpeed}
                    title="Moves with a multiple of the global speed instead of its own speed"
                  >
                    Global speed
                  </CheckboxLabel>
                </>
              )}
            </div>
          </div>
          <div className={cx(flexWrap, rightColumn)}>
            <Fader
              className={fader}
              max={255}
              step={1}
              value={state.value ?? 0}
              onChange={changeValue}
              hotkeys={faderHotkeys[0]}
              ariaLabel="Value"
            />
            {hasGradient && (
              <SyncedSpeedFader
                className={fader}
                {...gradientSpeedRange}
                quadraticScale={liveMemoryGradientFaderQuadraticScale}
                speed={gradientSpeed}
                sync={sync}
                onChange={changeGradientSpeed}
                hotkeys={faderHotkeys[1]}
                label="Move"
              />
            )}
          </div>
        </>
      )}
    </Widget>
  )
}
