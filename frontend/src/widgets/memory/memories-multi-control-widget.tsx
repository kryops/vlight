import { IdType } from '@vlight/types'
import { average } from '@vlight/utils'

import { setMemoryState } from '../../api'
import { useApiState } from '../../hooks/api'
import { Widget, WidgetPassthrough } from '../../ui/containers/widget'
import { Fader } from '../../ui/controls/fader/fader'
import { faderContainer } from '../../ui/css/fader-container'
import { iconMemory } from '../../ui/icons'

export interface MemoriesMultiControlWidgetProps extends WidgetPassthrough {
  memoryIds: IdType[]

  /** Defaults to the number of memories. */
  title?: string
}

/**
 * Widget to control multiple memories together.
 */
export const MemoriesMultiControlWidget = ({
  memoryIds,
  title,
  ...passThrough
}: MemoriesMultiControlWidgetProps) => {
  const memoryStates = useApiState('memories')

  const existingIds = memoryIds.filter(id => memoryStates[id])
  const on = existingIds.some(id => memoryStates[id]?.on)
  const commonValue = average(
    existingIds.map(id => memoryStates[id]?.value ?? 0)
  )

  const changeValue = (value: number) =>
    setMemoryState(existingIds, { value }, true)

  const toggleOn = () => setMemoryState(existingIds, { on: !on }, true)

  if (existingIds.length === 0) return null

  return (
    <Widget
      icon={iconMemory}
      title={title || `${existingIds.length} Memories`}
      onTitleClick={toggleOn}
      turnedOn={on}
      {...passThrough}
    >
      <div className={faderContainer}>
        <Fader max={255} step={1} value={commonValue} onChange={changeValue} />
      </div>
    </Widget>
  )
}
