import { css, cx } from '@linaria/core'
import { useMemo, useState } from 'react'
import { Action, ActionType, NamedActionsAction } from '@vlight/types'
import { assertNever } from '@vlight/utils'

import { useApiState, useMasterDataAndMaps } from '../../../../../hooks/api'
import { Button } from '../../../../../ui/buttons/button'
import { CheckboxLabel } from '../../../../../ui/forms/checkbox'
import { Select, SelectEntry } from '../../../../../ui/forms/select'
import { showPromptDialog } from '../../../../../ui/overlays/dialog'
import {
  convertToNamedAction,
  inlineNamedActions,
} from '../../action-references'
import {
  iconAdd,
  iconConvertToNamedAction,
  iconDelete,
  iconInlineAction,
  iconDown,
  iconExpand,
  iconRevert,
  iconUp,
} from '../../../../../ui/icons'
import { Icon } from '../../../../../ui/icons/icon'
import { baseline, primaryShade } from '../../../../../ui/styles'

import { describeAction } from './action-summary'
import { actionTypeNames, createAction, isEmptyAction } from './action-utils'
import {
  FixtureActionEditor,
  FixtureGroupActionEditor,
  LiveChaseActionEditor,
  LiveMemoryActionEditor,
  LiveMovementActionEditor,
  MemoryActionEditor,
} from './entity-action-editors'
import {
  ChannelsActionEditor,
  DmxMasterActionEditor,
  GlobalSpeedActionEditor,
  GlobalControlActionEditor,
  SequenceActionEditor,
  ButtonActionEditor,
  NamedActionsActionEditor,
} from './global-action-editors'

const actionContainer = css`
  padding: ${baseline(2)};
  margin: ${baseline(2)} 0;
  border: 1px solid ${primaryShade(1)};
`

const actionHeader = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: ${baseline(2)};
  margin-bottom: ${baseline(2)};
`

const actionHeaderCollapsed = css`
  margin-bottom: 0;
`

const summaryButton = css`
  flex: 1 1 0;
  min-width: ${baseline(40)};
  padding: ${baseline()} 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
`

const actionIndex = css`
  font-weight: bold;
`

const typeSelect = css`
  flex: 0 1 auto;
`

const revertToggle = css`
  cursor: pointer;
  white-space: nowrap;
`

const spacer = css`
  flex: 1 1 auto;
`

const emptyHint = css`
  opacity: 0.6;
  font-style: italic;
  margin: ${baseline(2)} 0;
`

/** Entries to select the type of an action, sorted by name. */
export const actionTypeEntries: SelectEntry<ActionType>[] = Object.entries(
  actionTypeNames
)
  .map(([value, label]) => ({ value: value as ActionType, label }))
  .sort((a, b) => a.label.localeCompare(b.label))

/**
 * Short description of a collapsed action, expanding it on click.
 */
function ActionSummary({
  action,
  onExpand,
}: {
  action: Action
  onExpand: () => void
}) {
  const masterDataAndMaps = useMasterDataAndMaps()
  const liveMemories = useApiState('liveMemories')
  const liveChases = useApiState('liveChases')
  const liveMovements = useApiState('liveMovements')
  const summary = describeAction(action, masterDataAndMaps, {
    liveMemories,
    liveChases,
    liveMovements,
  })

  return (
    <button
      type="button"
      className={summaryButton}
      title={summary}
      onClick={onExpand}
    >
      {summary}
    </button>
  )
}

/** An action that can optionally be reverted. */
type RevertableAction = Action & { revert?: boolean }

/**
 * Editor for the content of a single action, depending on its type.
 *
 * Additional properties of the action are kept.
 */
export function ActionContent({
  action,
  onChange,
}: {
  action: Action
  onChange: (action: Action) => void
}) {
  switch (action.type) {
    case 'fixture':
      return <FixtureActionEditor action={action} onChange={onChange} />
    case 'fixture-group':
      return <FixtureGroupActionEditor action={action} onChange={onChange} />
    case 'memory':
      return <MemoryActionEditor action={action} onChange={onChange} />
    case 'live-memory':
      return <LiveMemoryActionEditor action={action} onChange={onChange} />
    case 'live-chase':
      return <LiveChaseActionEditor action={action} onChange={onChange} />
    case 'live-movement':
      return <LiveMovementActionEditor action={action} onChange={onChange} />
    case 'channels':
      return <ChannelsActionEditor action={action} onChange={onChange} />
    case 'dmx-master':
      return <DmxMasterActionEditor action={action} onChange={onChange} />
    case 'global-speed':
      return <GlobalSpeedActionEditor action={action} onChange={onChange} />
    case 'global':
      return <GlobalControlActionEditor action={action} onChange={onChange} />
    case 'sequence':
      return <SequenceActionEditor action={action} onChange={onChange} />
    case 'button':
      return <ButtonActionEditor action={action} onChange={onChange} />
    case 'action':
      return <NamedActionsActionEditor action={action} onChange={onChange} />
    default:
      assertNever(action)
      return null
  }
}

export interface ActionsEditorProps<T extends Action> {
  actions: T[]
  onChange: (actions: T[]) => void

  /**
   * If set, displays a toggle for each action to revert it
   * (see {@link ProgrammableButtonDownAction.revert}).
   *
   * Defaults to `false`.
   */
  revertable?: boolean

  /** Label for the button to add an action. */
  addLabel?: string

  /** Label for the revert toggle. */
  revertLabel?: string

  /**
   * If set, displays a select for each action to move it to one of the given targets,
   * e.g. another step of a sequence.
   */
  moveTargets?: SelectEntry<number>[]

  /** Called when an action is moved to one of the {@link moveTargets}. */
  onMoveTo?: (index: number, target: number) => void
}

/**
 * Editor for a list of actions.
 *
 * Existing actions are collapsed initially, and display a short description
 * that can be clicked to expand them. Added (or empty) actions are expanded.
 */
export function ActionsEditor<T extends RevertableAction>({
  actions,
  onChange,
  revertable = false,
  addLabel = 'Add action',
  revertLabel = 'Revert on release',
  moveTargets,
  onMoveTo,
}: ActionsEditorProps<T>) {
  const moveTargetEntries = useMemo<SelectEntry<number | undefined>[]>(
    () => [{ value: undefined, label: 'Move to...' }, ...(moveTargets ?? [])],
    [moveTargets]
  )

  // Tracks the expanded actions by identity, so that the state is kept when
  // moving or removing actions.
  const [expanded, setExpanded] = useState(
    () => new Set<Action>(actions.filter(isEmptyAction))
  )
  const [prevActions, setPrevActions] = useState(actions)
  if (actions !== prevActions) {
    // Changed actions are new objects: keep them expanded if the action
    // they replaced at the same position was expanded
    const sameLength = actions.length === prevActions.length
    setPrevActions(actions)
    setExpanded(
      new Set(
        actions.filter(
          (action, index) =>
            expanded.has(action) ||
            (sameLength &&
              !prevActions.includes(action) &&
              expanded.has(prevActions[index]))
        )
      )
    )
  }

  const expand = (action: Action) =>
    setExpanded(current => new Set(current).add(action))

  const changeAction = (index: number, action: T) =>
    onChange(actions.map((it, i) => (i === index ? action : it)))

  const changeType = (index: number, type: ActionType) => {
    if (actions[index].type === type) return
    const newAction = createAction(type) as T
    if (actions[index].revert) newAction.revert = true
    changeAction(index, newAction)
  }

  const removeAction = (index: number) =>
    onChange(actions.filter((_, i) => i !== index))

  const moveAction = (index: number, offset: number) => {
    const newActions = [...actions]
    const [moved] = newActions.splice(index, 1)
    newActions.splice(index + offset, 0, moved)
    onChange(newActions)
  }

  const addAction = () => {
    const newAction = createAction('action') as T
    expand(newAction)
    onChange([...actions, newAction])
  }

  const convertAction = async (index: number) => {
    const action = actions[index]
    const name = await showPromptDialog({
      title: 'Convert to named action',
      label: 'Name',
      initialValue: actionTypeNames[action.type],
    })
    if (name === undefined) return
    changeAction(index, convertToNamedAction(action, name))
  }

  const inlineAction = (index: number) =>
    onChange(
      actions.flatMap((it, i) =>
        i === index ? inlineNamedActions<T>(it as NamedActionsAction & T) : [it]
      )
    )

  return (
    <>
      {actions.length === 0 && <div className={emptyHint}>No actions.</div>}
      {actions.map((action, index) => {
        const toggleRevert = () =>
          changeAction(index, { ...action, revert: !action.revert })
        const isExpanded = expanded.has(action)

        return (
          <div key={index} className={actionContainer}>
            <div
              className={cx(actionHeader, !isExpanded && actionHeaderCollapsed)}
            >
              {!isExpanded && (
                <Button
                  icon={iconExpand}
                  title="Expand action"
                  transparent
                  onClick={() => expand(action)}
                />
              )}
              <span className={actionIndex}>{index + 1}.</span>
              {isExpanded ? (
                <Select
                  aria-label="Action type"
                  entries={actionTypeEntries}
                  value={action.type}
                  onChange={type => changeType(index, type)}
                  className={typeSelect}
                />
              ) : (
                <ActionSummary
                  action={action}
                  onExpand={() => expand(action)}
                />
              )}
              {revertable && (
                <CheckboxLabel
                  className={revertToggle}
                  value={action.revert}
                  onChange={toggleRevert}
                  title="Reverts the changes of this action (if the affected state was not changed in the meantime)"
                >
                  <Icon icon={iconRevert} inline shade={1} /> {revertLabel}
                </CheckboxLabel>
              )}
              {isExpanded && <div className={spacer} />}
              {moveTargets && moveTargets.length > 0 && onMoveTo && (
                <Select
                  aria-label="Move to"
                  entries={moveTargetEntries}
                  value={undefined}
                  onChange={target =>
                    target !== undefined && onMoveTo(index, target)
                  }
                  className={typeSelect}
                />
              )}
              {action.type === 'action' ? (
                <Button
                  icon={iconInlineAction}
                  title="Inline: replace with copies of the named actions"
                  transparent
                  disabled={!action.ids?.length}
                  onClick={() => action.ids?.length && inlineAction(index)}
                />
              ) : (
                <Button
                  icon={iconConvertToNamedAction}
                  title="Convert to named action"
                  transparent
                  onClick={() => void convertAction(index)}
                />
              )}
              <Button
                icon={iconUp}
                title="Move up"
                transparent
                disabled={index === 0}
                onClick={() => index > 0 && moveAction(index, -1)}
              />
              <Button
                icon={iconDown}
                title="Move down"
                transparent
                disabled={index === actions.length - 1}
                onClick={() =>
                  index < actions.length - 1 && moveAction(index, 1)
                }
              />
              <Button
                icon={iconDelete}
                title="Remove action"
                transparent
                onClick={() => removeAction(index)}
              />
            </div>
            {isExpanded && (
              <ActionContent
                action={action}
                // the editors keep additional properties like `revert`
                onChange={newAction => changeAction(index, newAction as T)}
              />
            )}
          </div>
        )
      })}
      <Button icon={iconAdd} onClick={addAction}>
        {addLabel}
      </Button>
    </>
  )
}
