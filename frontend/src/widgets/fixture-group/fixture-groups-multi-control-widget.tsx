import {
  getCommonFixtureState,
  mergeFixtureStates,
  getCommonFixtureMapping,
  FixtureMappingPrefix,
} from '@vlight/controls'
import { FixtureState, IdType } from '@vlight/types'
import { isTruthy, isUnique } from '@vlight/utils'

import { setFixtureGroupState } from '../../api'
import { useApiState, useMasterDataAndMaps } from '../../hooks/api'
import {
  useCommonChannelStates,
  useCommonFixtureMapping,
} from '../../hooks/fixtures'
import { useDeepEqualMemo } from '../../hooks/performance'
import { WidgetPassthrough } from '../../ui/containers/widget'
import { iconGroup } from '../../ui/icons'
import { addMemoryFromFixtureState } from '../../pages/memories/memories-actions'
import { FixtureStateWidget } from '../fixture/fixture-state-widget'

export interface FixtureGroupsMultiControlWidgetProps extends WidgetPassthrough {
  groupIds: IdType[]

  /** If set, only these channel types are displayed. */
  mapping?: string[]

  /** Defaults to the number of groups. */
  title?: string

  limitedWidth?: boolean
}

/**
 * Widget to control multiple fixture groups together.
 */
export const FixtureGroupsMultiControlWidget = ({
  groupIds,
  mapping,
  title,
  limitedWidth,
  ...passThrough
}: FixtureGroupsMultiControlWidgetProps) => {
  const masterDataAndMaps = useMasterDataAndMaps()
  const { masterDataMaps } = masterDataAndMaps

  const groups = groupIds
    .map(id => masterDataMaps.fixtureGroups.get(id))
    .filter(isTruthy)
  const allFixtureIds = groups.flatMap(group => group.fixtures).filter(isUnique)
  const commonMapping = useCommonFixtureMapping(allFixtureIds, mapping)
  const channelStates = useCommonChannelStates(allFixtureIds)
  const fixtureGroupStates = useApiState('fixtureGroups')

  const commonState = useDeepEqualMemo(
    getCommonFixtureState(
      groups.map(group => ({
        state: fixtureGroupStates[group.id],
        mapping: getCommonFixtureMapping(group.fixtures, masterDataAndMaps),
      }))
    )
  )

  const changeFixtureGroupState = (newState: Partial<FixtureState>) => {
    const stateToApply = { ...newState }
    if (stateToApply.on === undefined && commonState.on) stateToApply.on = true

    for (const group of groups) {
      setFixtureGroupState(
        group.id,
        mergeFixtureStates(
          undefined,
          stateToApply,
          getCommonFixtureMapping(group.fixtures, masterDataAndMaps)
        ),
        true
      )
    }
  }

  const onSave = async () => {
    await addMemoryFromFixtureState({
      fixtureState: commonState,
      members: groups.map(group => FixtureMappingPrefix.Group + group.id),
      initialName: title,
    })
  }

  const onFlash = (on: boolean) =>
    setFixtureGroupState(
      groups.map(group => group.id),
      { on },
      true
    )

  if (groups.length === 0) return null

  return (
    <FixtureStateWidget
      icon={iconGroup}
      title={title || `${groups.length} Groups`}
      mapping={commonMapping}
      channelStates={channelStates}
      fixtureState={commonState}
      {...passThrough}
      onChange={changeFixtureGroupState}
      onSave={onSave}
      onFlash={onFlash}
      limitedWidth={limitedWidth}
    />
  )
}
