import { css } from '@linaria/core'
import { IdType } from '@vlight/types'
import { ReactElement, useEffect } from 'react'

import type { ApiState } from '../../api/worker/processing'
import { useApiStateEntry } from '../../hooks/api'
import { Button } from '../../ui/buttons/button'
import { iconCompactView, iconFullView } from '../../ui/icons'
import { showModal } from '../../ui/overlays/modal'
import { baseline } from '../../ui/styles'
import { StartStopButton, StartStopButtonProps } from '../start-stop-button'

const column = css`
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: ${baseline(1)};
`

export interface CompactLiveControlsProps {
  /** If not set, no start/stop button is displayed. */
  startStop?: StartStopButtonProps

  /** Opens the full view, usually in a dialog. */
  onOpen: () => void
}

/**
 * Content of a live entity widget in compact mode:
 * A start/stop button and a button to open the full view.
 */
export const CompactLiveControls = ({
  startStop,
  onOpen,
}: CompactLiveControlsProps) => (
  <div className={column}>
    {startStop && <StartStopButton {...startStop} />}
    <OpenFullViewButton onOpen={onOpen} />
  </div>
)

export interface OpenFullViewButtonProps {
  onOpen: () => void
}

/** Button to open the full view of a compact live entity widget. */
export const OpenFullViewButton = ({ onOpen }: OpenFullViewButtonProps) => (
  <Button
    icon={iconFullView}
    title="Open full view"
    transparent
    onClick={onOpen}
  />
)

export interface CompactViewButtonProps {
  compact: boolean | undefined
  onChange: (compact: boolean) => void
}

/** Toggles the compact view of a live entity widget. */
export const CompactViewButton = ({
  compact,
  onChange,
}: CompactViewButtonProps) => (
  <Button
    icon={iconCompactView}
    title="Compact view"
    transparent
    active={!!compact}
    onClick={() => onChange(!compact)}
  />
)

type LiveStateKey = 'liveChases' | 'liveMemories' | 'liveMovements'
type LiveState<TKey extends LiveStateKey> = ApiState[TKey][IdType]

interface LiveWidgetDialogContentProps<TKey extends LiveStateKey> {
  stateKey: TKey
  id: IdType
  render: (state: LiveState<TKey>) => ReactElement
  close: () => void
}

const LiveWidgetDialogContent = <TKey extends LiveStateKey>({
  stateKey,
  id,
  render,
  close,
}: LiveWidgetDialogContentProps<TKey>) => {
  const state = useApiStateEntry(stateKey, id) as LiveState<TKey> | undefined

  // e.g. deleted in another browser
  useEffect(() => {
    if (!state) close()
  }, [state, close])

  return state ? render(state) : null
}

/**
 * Shows the full widget of a live entity in a dialog.
 *
 * The widget is updated with the current state of the entity,
 * and the dialog closes when the entity is deleted.
 */
export function showLiveWidgetDialog<TKey extends LiveStateKey>(
  stateKey: TKey,
  id: IdType,
  render: (state: LiveState<TKey>) => ReactElement
): void {
  let closeHandler: ((value: null) => void) | undefined
  const close = () => closeHandler?.(null)

  void showModal<null>(
    {
      content: (
        <LiveWidgetDialogContent
          stateKey={stateKey}
          id={id}
          render={render}
          close={close}
        />
      ),
      showCloseButton: true,
      closeOnBackDrop: true,
    },
    handler => (closeHandler = handler)
  )
}
