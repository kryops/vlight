import { useState } from 'react'

import { useMasterData } from '../../hooks/api'
import { Collapsible } from '../../ui/containers/collapsible'
import { TwoColumDialogContainer } from '../../ui/containers/two-column-dialog'
import { FixtureListInput } from '../../ui/forms/fixture-list-input'
import { FixturesMultiControlWidget } from '../../widgets/fixture/fixtures-multi-control-widget'

/**
 * Collapsible widget to control multiple fixtures together.
 *
 * Allows selection by definition, type, and group.
 */
function FixturesMultiControlInner() {
  const [fixtureStrings, setFixtureStrings] = useState<string[]>([])

  return (
    <TwoColumDialogContainer
      left={
        <FixtureListInput value={fixtureStrings} onChange={setFixtureStrings} />
      }
      right={<FixturesMultiControlWidget fixtures={fixtureStrings} />}
      fullWidth
      preferSingleRow
    />
  )
}

/**
 * Collapsible widget to control multiple fixtures together.
 *
 * Allows selection by definition, type, and group.
 */
export const FixturesMultiControl = () => {
  const masterData = useMasterData()
  if (masterData.fixtures.length < 2) return null

  return (
    <Collapsible title="Multi Control">
      <FixturesMultiControlInner />
    </Collapsible>
  )
}
