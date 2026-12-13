import { IdType } from '@vlight/types'
import { useCallback, useState } from 'react'

import { useMasterData, useMasterDataMaps } from '../../hooks/api'
import { useShallowEqualMemo } from '../../hooks/performance'
import { Collapsible } from '../../ui/containers/collapsible'
import { TwoColumDialogContainer } from '../../ui/containers/two-column-dialog'
import { MultiToggleInput } from '../../ui/forms/multi-toggle-input'
import { FixtureGroupsMultiControlWidget } from '../../widgets/fixture-group/fixture-groups-multi-control-widget'

function FixtureGroupMultiControlInner() {
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([])

  const masterData = useMasterData()
  const masterDataMaps = useMasterDataMaps()

  const fixtureGroupIds = useShallowEqualMemo(
    masterData.fixtureGroups.map(it => it.id)
  )
  const getDisplayValue = useCallback(
    (id: IdType) => masterDataMaps.fixtureGroups.get(id)?.name ?? id,
    [masterDataMaps]
  )

  return (
    <TwoColumDialogContainer
      left={
        <MultiToggleInput
          value={selectedGroupIds}
          entries={fixtureGroupIds}
          onChange={setSelectedGroupIds}
          getDisplayValue={getDisplayValue}
        />
      }
      right={<FixtureGroupsMultiControlWidget groupIds={selectedGroupIds} />}
      fullWidth
      preferSingleRow
    />
  )
}

/**
 * Collapsible widget to control multiple fixture groups together.
 */
export const FixtureGroupMultiControl = () => {
  const masterData = useMasterData()
  if (masterData.fixtureGroups.length < 2) return null

  return (
    <Collapsible title="Multi Control">
      <FixtureGroupMultiControlInner />
    </Collapsible>
  )
}
