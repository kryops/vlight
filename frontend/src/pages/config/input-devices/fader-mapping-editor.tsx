import { css } from '@linaria/core'
import {
  FaderTarget,
  FaderTargetType,
  IdType,
  InputFaderMapping,
  InputMapping,
} from '@vlight/types'
import {
  faderTargetSupportsCoupleOn,
  FixtureMappingPrefix,
} from '@vlight/controls'
import { ReactNode, useCallback } from 'react'

import { useMasterDataAndMaps } from '../../../hooks/api'
import { useCommonFixtureMapping } from '../../../hooks/fixtures'
import { useShallowEqualMemo } from '../../../hooks/performance'
import { CheckboxLabel } from '../../../ui/forms/checkbox'
import { FixtureListInput } from '../../../ui/forms/fixture-list-input'
import { Label } from '../../../ui/forms/label'
import { MultiToggleInput } from '../../../ui/forms/multi-toggle-input'
import { Select, SelectEntry } from '../../../ui/forms/select'
import { NumberInput } from '../../../ui/forms/typed-input'

import {
  faderTargetPropertyEntries,
  faderTargetTypeNames,
  useLiveEntityIds,
} from './input-mapping-utils'

const clickable = css`
  cursor: pointer;
`

const faderTargetTypeEntries: SelectEntry<FaderTargetType | 'none'>[] = [
  { value: 'none', label: 'None' },
  ...Object.entries(faderTargetTypeNames).map(([value, label]) => ({
    value: value as FaderTargetType,
    label,
  })),
]

function createFaderTarget(type: FaderTargetType): FaderTarget {
  switch (type) {
    case 'channel':
      return { type, channel: 1 }
    case 'dmx-master':
    case 'global-speed':
      return { type }
    case 'fixture':
      return { type, members: [], channel: 'm' }
    case 'fixture-group':
      return { type, ids: [], channel: 'm' }
    case 'memory':
      return { type, ids: [] }
    case 'live-memory':
    case 'live-chase':
      return { type, ids: [], property: 'value' }
    case 'live-movement':
      return { type, ids: [], property: 'scaleX' }
  }
}

/**
 * Editor for the mapping of a fader or encoder to a target.
 */
export function FaderMappingEditor({
  mapping,
  onChange,
  encoder,
  labelInput,
}: {
  mapping: InputFaderMapping | undefined
  onChange: (mapping: InputMapping | undefined) => void
  encoder: boolean
  /** Input for the mapping's label, displayed below the type selection. */
  labelInput: ReactNode
}) {
  const changeType = (type: FaderTargetType | 'none') => {
    if (type === (mapping?.target.type ?? 'none')) return
    if (type === 'none') return onChange(undefined)
    const target = createFaderTarget(type)
    onChange({
      type: 'fader',
      // keep the label when switching between target types
      ...(mapping?.label && { label: mapping.label }),
      target,
      // coupled by default where supported
      ...(faderTargetSupportsCoupleOn(target) && { coupleOn: true }),
    })
  }

  const changeTarget = (target: FaderTarget) =>
    mapping &&
    onChange({
      ...mapping,
      target,
      coupleOn: faderTargetSupportsCoupleOn(target)
        ? mapping.coupleOn
        : undefined,
    })

  return (
    <>
      <Label
        label="Target"
        input={
          <Select
            entries={faderTargetTypeEntries}
            value={mapping?.target.type ?? 'none'}
            onChange={changeType}
          />
        }
        description={
          encoder
            ? 'The encoder changes the value relative to its current value.'
            : undefined
        }
      />
      {labelInput}
      {mapping && (
        <FaderTargetEditor target={mapping.target} onChange={changeTarget} />
      )}
      {mapping && faderTargetSupportsCoupleOn(mapping.target) && (
        <CheckboxLabel
          className={clickable}
          value={!!mapping.coupleOn}
          onChange={coupleOn =>
            onChange({ ...mapping, coupleOn: coupleOn || undefined })
          }
          title="Moving the fader above 0 turns the target on, moving it to 0 turns it off"
        >
          Turn on/off with the value
        </CheckboxLabel>
      )}
    </>
  )
}

function FixtureChannelSelect({
  members,
  value,
  onChange,
}: {
  members: string[]
  value: string
  onChange: (channel: string) => void
}) {
  const mapping = useCommonFixtureMapping(members)
  const entries = mapping.includes(value) ? mapping : [value, ...mapping]
  return (
    <Label
      label="Channel"
      input={<Select entries={entries} value={value} onChange={onChange} />}
    />
  )
}

function FaderTargetEditor({
  target,
  onChange,
}: {
  target: FaderTarget
  onChange: (target: FaderTarget) => void
}) {
  const { masterData, masterDataMaps } = useMasterDataAndMaps()
  const memoryIds = useShallowEqualMemo(masterData.memories.map(it => it.id))
  const groupIds = useShallowEqualMemo(
    masterData.fixtureGroups.map(it => it.id)
  )
  const getMemoryName = useCallback(
    (id: IdType) => masterDataMaps.memories.get(id)?.name ?? id,
    [masterDataMaps]
  )
  const getGroupName = useCallback(
    (id: IdType) => masterDataMaps.fixtureGroups.get(id)?.name ?? id,
    [masterDataMaps]
  )
  const liveEntities = useLiveEntityIds(target.type)

  switch (target.type) {
    case 'channel':
      return (
        <Label
          label="DMX Channel"
          input={
            <NumberInput
              value={target.channel}
              min={1}
              max={512}
              onChange={channel =>
                onChange({ ...target, channel: channel ?? 1 })
              }
            />
          }
        />
      )

    case 'dmx-master':
    case 'global-speed':
      return null

    case 'fixture':
      return (
        <>
          <FixtureListInput
            value={target.members}
            onChange={members => onChange({ ...target, members })}
            compact
          />
          <FixtureChannelSelect
            members={target.members}
            value={target.channel}
            onChange={channel => onChange({ ...target, channel })}
          />
        </>
      )

    case 'fixture-group':
      return (
        <>
          <MultiToggleInput
            value={target.ids}
            entries={groupIds}
            onChange={ids => onChange({ ...target, ids })}
            getDisplayValue={getGroupName}
          />
          <FixtureChannelSelect
            members={target.ids.map(id => FixtureMappingPrefix.Group + id)}
            value={target.channel}
            onChange={channel => onChange({ ...target, channel })}
          />
        </>
      )

    case 'memory':
      return (
        <MultiToggleInput
          value={target.ids}
          entries={memoryIds}
          onChange={ids => onChange({ ...target, ids })}
          getDisplayValue={getMemoryName}
        />
      )

    case 'live-memory':
    case 'live-chase':
    case 'live-movement':
      return (
        <>
          <MultiToggleInput
            value={target.ids}
            entries={liveEntities.allIds}
            onChange={ids => onChange({ ...target, ids })}
            getDisplayValue={liveEntities.getDisplayValue}
          />
          <Label
            label="Property"
            input={
              <Select
                entries={faderTargetPropertyEntries[target.type]}
                value={target.property}
                onChange={property =>
                  onChange({ ...target, property } as FaderTarget)
                }
              />
            }
          />
        </>
      )
  }
}
