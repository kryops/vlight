import { getCommonFixtureState, mergeFixtureStates } from '@vlight/controls'
import { FixtureState } from '@vlight/types'
import { isTruthy } from '@vlight/utils'

import { setFixtureState } from '../../api'
import { useApiState, useMasterDataMaps } from '../../hooks/api'
import {
  useCommonChannelStates,
  useCommonFixtureMapping,
  useFixtureList,
} from '../../hooks/fixtures'
import { useDeepEqualMemo } from '../../hooks/performance'
import { WidgetPassthrough } from '../../ui/containers/widget'
import { iconLights } from '../../ui/icons'
import { addMemoryFromFixtureState } from '../../pages/memories/memories-actions'

import { FixtureStateWidget } from './fixture-state-widget'

export interface FixturesMultiControlWidgetProps extends WidgetPassthrough {
  /** Fixture list entries. */
  fixtures: string[]

  /** If set, only these channel types are displayed. */
  mapping?: string[]

  /** Defaults to the number of fixtures. */
  title?: string

  limitedWidth?: boolean
}

/**
 * Widget to control multiple fixtures together.
 */
export const FixturesMultiControlWidget = ({
  fixtures,
  mapping,
  title,
  limitedWidth,
  ...passThrough
}: FixturesMultiControlWidgetProps) => {
  const masterDataMaps = useMasterDataMaps()
  const commonMapping = useCommonFixtureMapping(fixtures, mapping)
  const channelStates = useCommonChannelStates(fixtures)
  const fixtureStates = useApiState('fixtures')

  const allFixtureIds = useFixtureList(fixtures)
  const allFixtures = allFixtureIds
    .map(id => masterDataMaps.fixtures.get(id))
    .filter(isTruthy)

  const commonFixtureState = useDeepEqualMemo(
    getCommonFixtureState(
      allFixtures.map(fixture => ({
        state: fixtureStates[fixture.id],
        mapping: masterDataMaps.fixtureTypes.get(fixture.type)?.mapping ?? [],
      }))
    )
  )

  const changeFixtureState = (newState: Partial<FixtureState>) => {
    const stateToApply = { ...newState }
    if (stateToApply.on === undefined && commonFixtureState.on)
      stateToApply.on = true

    // We group fixtures by type to reduce the mapping accordingly
    const allTypeIds = new Set(allFixtures.map(fixture => fixture.type))

    for (const typeId of allTypeIds) {
      const fixtureIds = allFixtures
        .filter(fixture => fixture.type === typeId)
        .map(fixture => fixture.id)
      const stateForFixtures = mergeFixtureStates(
        undefined,
        stateToApply,
        masterDataMaps.fixtureTypes.get(typeId)?.mapping
      )
      setFixtureState(fixtureIds, stateForFixtures, true)
    }
  }

  const onSave = async () => {
    await addMemoryFromFixtureState({
      fixtureState: commonFixtureState,
      members: fixtures,
      initialName: title,
    })
  }

  const onFlash = (on: boolean) => setFixtureState(allFixtureIds, { on }, true)

  if (allFixtureIds.length === 0) return null

  return (
    <FixtureStateWidget
      icon={iconLights}
      title={title || `${allFixtureIds.length} Fixtures`}
      mapping={commonMapping}
      channelStates={channelStates}
      fixtureState={commonFixtureState}
      {...passThrough}
      onChange={changeFixtureState}
      onSave={onSave}
      onFlash={onFlash}
      limitedWidth={limitedWidth}
    />
  )
}
