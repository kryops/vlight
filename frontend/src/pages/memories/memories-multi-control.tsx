import { IdType } from '@vlight/types'
import { useCallback, useState } from 'react'

import { useMasterData, useMasterDataMaps } from '../../hooks/api'
import { useShallowEqualMemo } from '../../hooks/performance'
import { Collapsible } from '../../ui/containers/collapsible'
import { TwoColumDialogContainer } from '../../ui/containers/two-column-dialog'
import { MultiToggleInput } from '../../ui/forms/multi-toggle-input'
import { MemoriesMultiControlWidget } from '../../widgets/memory/memories-multi-control-widget'

function MemoriesMultiControlInner() {
  const [selectedMemoryIds, setSelectedMemoryIds] = useState<string[]>([])

  const masterData = useMasterData()
  const masterDataMaps = useMasterDataMaps()

  const getDisplayValue = useCallback(
    (id: IdType) => masterDataMaps.memories.get(id)?.name ?? id,
    [masterDataMaps.memories]
  )

  const memoryIds = useShallowEqualMemo(masterData.memories.map(it => it.id))

  return (
    <TwoColumDialogContainer
      left={
        <MultiToggleInput
          value={selectedMemoryIds}
          entries={memoryIds}
          onChange={setSelectedMemoryIds}
          getDisplayValue={getDisplayValue}
        />
      }
      right={<MemoriesMultiControlWidget memoryIds={selectedMemoryIds} />}
      fullWidth
    />
  )
}

/**
 * Collapsible widget to control multiple memories together.
 */
export const MemoriesMultiControl = () => {
  const masterData = useMasterData()
  if (masterData.memories.length < 2) return null

  return (
    <Collapsible title="Multi Control">
      <MemoriesMultiControlInner />
    </Collapsible>
  )
}
