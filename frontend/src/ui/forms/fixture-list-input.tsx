import {
  FixtureMappingPrefix,
  hasFixtureMappingSegments,
  mapFixtureList,
  splitSegmentsPrefix,
  toggleFixtureMappingSegments,
} from '@vlight/controls'
import { EntityName, Fixture, FixtureGroup, FixtureType } from '@vlight/types'
import { css } from '@linaria/core'
import { useState } from 'react'

import { useMasterDataAndMaps, useRawMasterData } from '../../hooks/api'
import { cx } from '../../util/styles'
import { Button } from '../buttons/button'
import { flexAuto, verticalFlexContainer, flexContainer } from '../css/flex'
import {
  iconList,
  iconChannels,
  iconFixtureType,
  iconGroup,
  iconLight,
  iconLights,
  iconSegments,
} from '../icons'
import { baseline, iconShade } from '../styles'
import { useDelayedState } from '../../hooks/delayed-state'

import { SortableFixtureMapping } from './sortable-fixture-mapping'
import { FixtureChannelMappingList } from './fixture-channel-mapping-list'

const container = verticalFlexContainer

const categoryContainer = flexContainer

const categoryEntry = css`
  flex: 1 1 0;
  display: flex;
  align-items: center;
  justify-content: center;

  &:first-child {
    margin-left: 0;
  }
`

const categoryEntry_compact = css`
  padding-left: ${baseline()};
  padding-right: ${baseline()};
`

const scrollContainer = css`
  flex-grow: 1;
  margin-top: ${baseline()};
  height: ${baseline(84)};
  max-height: 80vh;
  overflow-y: auto;
`

const scrollContainer_compact = css`
  height: ${baseline(48)};
`

const listEntry = css`
  margin-top: 0;
  margin-bottom: ${baseline()};
  text-align: left;
  width: auto;
`

interface FixtureListCategory {
  icon: string
  label: string
  /** Not set for categories that do not list entities. */
  entity?: EntityName
  useRawMasterData?: boolean
  prefix: FixtureMappingPrefix | ''
}

type ListEntityType = Fixture | FixtureType | FixtureGroup

const fixtureCategory: FixtureListCategory = {
  icon: iconLight,
  label: 'Fixture',
  entity: 'fixtures',
  prefix: '',
}

const allFixturesCategory: FixtureListCategory = {
  icon: iconLights,
  label: 'All by definition',
  entity: 'fixtures',
  prefix: FixtureMappingPrefix.All,
  useRawMasterData: true,
}

const fixtureTypeCategory: FixtureListCategory = {
  icon: iconFixtureType,
  label: 'Type',
  entity: 'fixtureTypes',
  prefix: FixtureMappingPrefix.Type,
}

const groupCategory: FixtureListCategory = {
  icon: iconGroup,
  label: 'Group',
  entity: 'fixtureGroups',
  prefix: FixtureMappingPrefix.Group,
}

const channelMappingCategory: FixtureListCategory = {
  icon: iconChannels,
  label: 'Channels',
  prefix: FixtureMappingPrefix.Mapping,
}

const categories: FixtureListCategory[] = [
  fixtureCategory,
  allFixturesCategory,
  fixtureTypeCategory,
  groupCategory,
  channelMappingCategory,
]

function getCountByCategory(
  fullValue: string[]
): Map<FixtureListCategory, number> {
  const value = fullValue.map(entry => splitSegmentsPrefix(entry).base)
  return new Map(
    categories
      .map(category => {
        if (category.prefix === '') {
          return value.filter(entry =>
            Object.values(FixtureMappingPrefix).every(
              prefix => !entry.startsWith(prefix)
            )
          ).length
        }
        return value.filter(entry => entry.startsWith(category.prefix)).length
      })
      .map<[FixtureListCategory, number]>((count, index) => [
        categories[index],
        count,
      ])
  )
}

export interface FixtureListInputProps {
  value: string[] | undefined
  onChange: (value: string[]) => void

  /**
   * Controls whether to hide fixture groups from the selection.
   *
   * Defaults to `false`.
   */
  hideGroupMode?: boolean

  /**
   * Controls whether to allow re-ordering the seleced entries.
   *
   * Defaults to `false`.
   */
  ordering?: boolean

  /**
   * Reduces the height if set.
   *
   * Defaults to `false`.
   */
  compact?: boolean

  /**
   * If set, only entries are offered that contain at least one fixture
   * whose type has all of the given channels.
   */
  requiredChannels?: string[]

  /**
   * Controls whether entries containing fixtures with segments
   * can be split into their segments.
   *
   * Defaults to `false`.
   */
  segments?: boolean
}

/**
 * Input component to select a fixture string list.
 */
export const FixtureListInput = ({
  value,
  onChange,
  hideGroupMode = false,
  ordering = false,
  compact = false,
  requiredChannels,
  segments = false,
}: FixtureListInputProps) => {
  // We apply the changed value immediately, as otherwise the list might flicker
  const [localValue, setLocalValue] = useDelayedState<string[] | null>(null)

  const valueToDisplay = localValue ?? value ?? []
  const onChangeWrapper = (newValue: string[]) => {
    onChange(newValue)
    setLocalValue(newValue)
    setLocalValue(null, true)
  }

  const rawMasterData = useRawMasterData()
  const { masterData, masterDataMaps } = useMasterDataAndMaps()
  const [activeCategory, setActiveCategory] = useState(
    ordering ? null : categories[0]
  )

  const base = activeCategory?.useRawMasterData ? rawMasterData : masterData

  const allEntities = activeCategory?.entity
    ? (base[activeCategory.entity] as Array<
        FixtureType | Fixture | FixtureGroup
      >)
    : []

  const fixtureCountByEntity = new Map<ListEntityType, number>(
    allEntities
      .map<number>(entity => {
        if (activeCategory === allFixturesCategory)
          return (entity as Fixture).count ?? 1
        if (activeCategory === fixtureTypeCategory)
          return masterData.fixtures.filter(it => it.type === entity.id).length
        if (activeCategory === groupCategory)
          return (entity as FixtureGroup).fixtures.length

        return 1
      })
      .map<[ListEntityType, number]>((count, index) => [
        allEntities[index],
        count,
      ])
  )

  const countByCategory = getCountByCategory(valueToDisplay)

  const hasRequiredChannels = (entry: string) => {
    if (!requiredChannels?.length) return true
    return mapFixtureList([entry], {
      masterData,
      masterDataMaps,
    }).some(fixtureId => {
      const fixture = masterDataMaps.fixtures.get(fixtureId)
      const mapping = fixture
        ? masterDataMaps.fixtureTypes.get(fixture.type)?.mapping
        : undefined
      return requiredChannels.every(channel => mapping?.includes(channel))
    })
  }

  const entities = allEntities.filter(entity => {
    const fixtureCount = fixtureCountByEntity.get(entity) ?? 0
    return (
      fixtureCount >= 1 &&
      hasRequiredChannels((activeCategory?.prefix ?? '') + entity.id)
    )
  })

  const allMappedFixtures = new Set(
    mapFixtureList(valueToDisplay, {
      masterData,
      masterDataMaps,
    })
  )

  const availableCategories = hideGroupMode
    ? categories.filter(it => it !== groupCategory)
    : categories

  const onCategoryClick = (_event: any, category: FixtureListCategory | null) =>
    setActiveCategory(category)

  const masterDataAndMaps = { masterData, masterDataMaps }
  const splittableEntries = segments
    ? valueToDisplay.filter(entry =>
        hasFixtureMappingSegments(
          splitSegmentsPrefix(entry).base,
          masterDataAndMaps
        )
      )
    : []
  const allSplit =
    splittableEntries.length > 0 &&
    splittableEntries.every(entry => splitSegmentsPrefix(entry).segments)

  const toggleAllSegments = () =>
    onChangeWrapper(
      valueToDisplay.map(entry =>
        splittableEntries.includes(entry)
          ? toggleFixtureMappingSegments(entry, !allSplit)
          : entry
      )
    )

  const isEntrySelected = (entry: string) =>
    valueToDisplay.some(it => splitSegmentsPrefix(it).base === entry)

  const onEntryClick = (_event: any, entry: string) =>
    onChangeWrapper(
      isEntrySelected(entry)
        ? valueToDisplay.filter(it => splitSegmentsPrefix(it).base !== entry)
        : [
            ...valueToDisplay,
            // new entries follow the "split all" state
            allSplit && hasFixtureMappingSegments(entry, masterDataAndMaps)
              ? toggleFixtureMappingSegments(entry, true)
              : entry,
          ]
    )

  return (
    <div className={cx(flexAuto, container)}>
      <div className={categoryContainer}>
        {ordering && (
          <Button<null>
            className={cx(categoryEntry, compact && categoryEntry_compact)}
            active={activeCategory === null}
            icon={iconList}
            iconColor={iconShade(0)}
            onClick={onCategoryClick}
            onClickArg={null}
            title="Selection"
          />
        )}
        {availableCategories.map((category, index) => {
          const count = countByCategory.get(category) ?? 0

          return (
            <Button<FixtureListCategory>
              key={index}
              className={cx(categoryEntry, compact && categoryEntry_compact)}
              active={category === activeCategory}
              onClick={onCategoryClick}
              onClickArg={category}
              title={category.label}
              ariaLabel={category.label}
              icon={category.icon}
              iconColor={iconShade(0)}
            >
              {count > 0 && ` ${count}`}
            </Button>
          )
        })}
        {splittableEntries.length > 0 && (
          <Button
            className={cx(categoryEntry, compact && categoryEntry_compact)}
            active={allSplit}
            icon={iconSegments}
            iconColor={iconShade(0)}
            onClick={toggleAllSegments}
            title={
              allSplit
                ? 'Merge all fixture segments'
                : 'Split all fixtures into segments'
            }
            ariaLabel="Split all fixtures into segments"
          />
        )}
      </div>
      {activeCategory === null && (
        <SortableFixtureMapping
          value={valueToDisplay}
          onChange={onChangeWrapper}
          compact={compact}
          segments={segments}
        />
      )}
      {activeCategory === channelMappingCategory && (
        <FixtureChannelMappingList
          value={valueToDisplay}
          isEntrySelected={isEntrySelected}
          onEntryClick={onEntryClick}
          isEntryAllowed={hasRequiredChannels}
          listClassName={cx(
            scrollContainer,
            compact && scrollContainer_compact
          )}
          entryClassName={listEntry}
        />
      )}
      {activeCategory?.entity && (
        <div
          className={cx(scrollContainer, compact && scrollContainer_compact)}
        >
          {entities.map(entity => {
            const entry = activeCategory?.prefix + entity.id
            const active = isEntrySelected(entry)
            const text =
              entity.name +
              (activeCategory !== fixtureCategory
                ? ` [${fixtureCountByEntity.get(entity)}]`
                : '')

            return (
              <Button<string>
                key={entity.id}
                className={listEntry}
                active={active}
                block
                onClick={onEntryClick}
                onClickArg={entry}
                disabled={
                  activeCategory === fixtureCategory &&
                  !active &&
                  allMappedFixtures.has(entity.id)
                }
              >
                {text}
              </Button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export const FixtureListEditor = (props: FixtureListInputProps) => {
  const [localState, setLocalState] = useState(props.value)
  const onChange = (value: string[]) => {
    setLocalState(value)
    props.onChange(value)
  }
  return <FixtureListInput {...props} value={localState} onChange={onChange} />
}
