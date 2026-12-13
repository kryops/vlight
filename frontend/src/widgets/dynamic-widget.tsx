import { FixtureWidgetConfig, WidgetConfig } from '@vlight/types'
import { assertNever, isUnique, toArray } from '@vlight/utils'

import { useMasterDataMaps } from '../hooks/api'
import { useFixtureList } from '../hooks/fixtures'
import { WidgetPassthrough } from '../ui/containers/widget'

import { UniverseWidget } from './universe/universe-widget'
import { ChannelsWidget } from './channels/channels-widget'
import { FixtureWidget } from './fixture/fixture-widget'
import { FixturesMultiControlWidget } from './fixture/fixtures-multi-control-widget'
import { FixtureGroupWidget } from './fixture-group/fixture-group-widget'
import { FixtureGroupsMultiControlWidget } from './fixture-group/fixture-groups-multi-control-widget'
import { MemoryWidget } from './memory/memory-widget'
import { MemoriesMultiControlWidget } from './memory/memories-multi-control-widget'
import { MapWidget } from './map/map-widget'
import { LiveMemoryWidget } from './memory/live-memory-widget'
import { LiveChaseWidget } from './chase/live-chase-widget'
import { LiveMovementWidget } from './movement/live-movement-widget'
import { DmxMasterWidget } from './global/dmx-master-widget'
import { ControlsWidget } from './global/controls-widget'
import { ButtonsWidget } from './button/buttons-widget'
import { SequenceWidget } from './sequence/sequence-widget'
import { LiveEntitiesListWidget } from './compact/live-entities-list-widget'

interface DynamicFixturesWidgetProps extends WidgetPassthrough {
  config: FixtureWidgetConfig
}

/**
 * Renders a widget for each fixture of a fixture list,
 * or a single widget for all of them.
 */
const DynamicFixturesWidget = ({
  config,
  ...passThrough
}: DynamicFixturesWidgetProps) => {
  const { fixtures } = useMasterDataMaps()
  const fixtureList = toArray(config.id)
  const fixtureIds = useFixtureList(fixtureList).filter(isUnique)

  if (config.combined) {
    return (
      <FixturesMultiControlWidget
        fixtures={fixtureList}
        mapping={config.mapping}
        title={config.title}
        limitedWidth
        {...passThrough}
      />
    )
  }

  return (
    <>
      {fixtureIds.map(id => {
        const fixture = fixtures.get(id)
        return fixture ? (
          <FixtureWidget
            key={`fixture${id}`}
            fixture={fixture}
            mapping={config.mapping}
            {...passThrough}
          />
        ) : null
      })}
    </>
  )
}

export interface DynamicWidgetProps extends WidgetPassthrough {
  config: WidgetConfig
}

/**
 * Component that renders a widget based on a dynamic widget configuration.
 */
export const DynamicWidget = ({
  config,
  ...passThrough
}: DynamicWidgetProps) => {
  const { fixtureGroups, memories, sequences } = useMasterDataMaps()

  // TODO investigate why the keys are needed

  switch (config.type) {
    case 'universe':
      return (
        <UniverseWidget
          key={`universe${config.from}-${config.to}-${config.title}`}
          from={config.from}
          to={config.to}
          title={config.title}
          {...passThrough}
        />
      )

    case 'channels':
      return (
        <ChannelsWidget
          key={`channels${config.from}-${config.to}-${config.title}`}
          from={config.from}
          to={config.to}
          title={config.title}
          {...passThrough}
        />
      )

    case 'fixture':
      return <DynamicFixturesWidget config={config} {...passThrough} />

    case 'fixture-group':
      if (config.combined) {
        return (
          <FixtureGroupsMultiControlWidget
            groupIds={toArray(config.id)}
            mapping={config.mapping}
            title={config.title}
            limitedWidth
            {...passThrough}
          />
        )
      }
      return (
        <>
          {toArray(config.id).map(id => {
            const fixtureGroup = fixtureGroups.get(id)
            return fixtureGroup ? (
              <FixtureGroupWidget
                key={`fixture-group${id}`}
                group={fixtureGroup}
                mapping={config.mapping}
                {...passThrough}
              />
            ) : null
          })}
        </>
      )

    case 'memory':
      if (config.combined) {
        return (
          <MemoriesMultiControlWidget
            memoryIds={toArray(config.id)}
            title={config.title}
            {...passThrough}
          />
        )
      }
      return (
        <>
          {toArray(config.id).map(id => {
            const memory = memories.get(id)
            return memory ? (
              <MemoryWidget
                key={`memory${id}`}
                memory={memory}
                {...passThrough}
              />
            ) : null
          })}
        </>
      )

    case 'live-memory':
      if (config.combined) {
        return (
          <LiveEntitiesListWidget
            type="live-memory"
            ids={toArray(config.id)}
            title={config.title}
            {...passThrough}
          />
        )
      }
      return (
        <>
          {toArray(config.id).map(id => {
            return (
              <LiveMemoryWidget
                key={`live-memory${id}`}
                id={id}
                {...passThrough}
              />
            )
          })}
        </>
      )

    case 'live-chase':
      if (config.combined) {
        return (
          <LiveEntitiesListWidget
            type="live-chase"
            ids={toArray(config.id)}
            title={config.title}
            {...passThrough}
          />
        )
      }
      return (
        <>
          {toArray(config.id).map(id => {
            return (
              <LiveChaseWidget
                key={`live-chase${id}`}
                id={id}
                {...passThrough}
              />
            )
          })}
        </>
      )

    case 'live-movement':
      if (config.combined) {
        return (
          <LiveEntitiesListWidget
            type="live-movement"
            ids={toArray(config.id)}
            title={config.title}
            {...passThrough}
          />
        )
      }
      return (
        <>
          {toArray(config.id).map(id => {
            return (
              <LiveMovementWidget
                key={`live-movement${id}`}
                id={id}
                {...passThrough}
              />
            )
          })}
        </>
      )

    case 'map':
      return <MapWidget />

    case 'dmx-master':
      return <DmxMasterWidget {...passThrough} />

    case 'controls':
      return <ControlsWidget {...passThrough} />

    case 'buttons':
      return (
        <ButtonsWidget
          ids={config.ids ?? []}
          title={config.title}
          {...passThrough}
        />
      )

    case 'sequence':
      return (
        <>
          {toArray(config.id).map(id => {
            const sequence = sequences.get(id)
            return sequence ? (
              <SequenceWidget
                key={`sequence${id}`}
                sequence={sequence}
                {...passThrough}
              />
            ) : null
          })}
        </>
      )

    default:
      assertNever(config)
      return null
  }
}
