import {
  ChannelType,
  foreignSegmentChannel,
  getChannelMappingEntry,
  mapFixtureList,
  parseChannelMappingEntry,
  sortChannels,
} from '@vlight/controls'
import { css } from '@linaria/core'
import { useState } from 'react'

import { useMasterDataAndMaps } from '../../hooks/api'
import { Button } from '../buttons/button'
import { iconAdd, iconClose } from '../icons'
import { baseline, iconShade } from '../styles'

import { Select, SelectEntry } from './select'

const builder = css`
  display: flex;
  align-items: center;
  gap: ${baseline()};
  margin-bottom: ${baseline()};
`

const channelSelect = css`
  /* the options must not influence the width of dynamic-width dialogs */
  flex: 1 1 0;
  min-width: 0;
`

const builderButton = css`
  flex: 0 0 auto;
  margin: 0;
`

interface ChannelMappingPreset {
  label: string
  channels: string[]
}

const presets: ChannelMappingPreset[] = [
  {
    label: 'Color',
    channels: [ChannelType.Red, ChannelType.Green, ChannelType.Blue],
  },
  // not a well-known channel type, but commonly used
  { label: 'Strobe', channels: ['str'] },
  { label: 'Movement', channels: [ChannelType.Pan, ChannelType.Tilt] },
]

const presetLabels = new Map(
  presets.map(preset => [getChannelMappingEntry(preset.channels), preset.label])
)

/**
 * Returns a display label for a `mapping:` fixture mapping string,
 * e.g. `Color (R + G + B)` or `W + STR`.
 */
export function getChannelMappingLabel(entry: string): string {
  const channels = parseChannelMappingEntry(entry) ?? []
  const channelsLabel = channels.map(it => it.toUpperCase()).join(' + ')
  const presetLabel = presetLabels.get(getChannelMappingEntry(channels))
  return presetLabel ? `${presetLabel} (${channelsLabel})` : channelsLabel
}

export interface FixtureChannelMappingListProps {
  /** The full value of the fixture list input. */
  value: string[]
  isEntrySelected: (entry: string) => boolean
  onEntryClick: (event: unknown, entry: string) => void
  /** Whether the entry is allowed in the current context. */
  isEntryAllowed: (entry: string) => boolean
  listClassName: string
  entryClassName: string
}

/**
 * Selects fixtures by the channels contained in their fixture type's mapping.
 *
 * Presets can be selected directly;
 * the builder creates entries for single channels and custom combinations.
 */
export const FixtureChannelMappingList = ({
  value,
  isEntrySelected,
  onEntryClick,
  isEntryAllowed,
  listClassName,
  entryClassName,
}: FixtureChannelMappingListProps) => {
  const masterDataAndMaps = useMasterDataAndMaps()
  const { masterData, masterDataMaps } = masterDataAndMaps
  const [draft, setDraft] = useState<string[]>([])

  const usedChannels = sortChannels(
    masterData.fixtures
      .flatMap(
        fixture => masterDataMaps.fixtureTypes.get(fixture.type)?.mapping ?? []
      )
      .filter(channel => channel !== foreignSegmentChannel)
  )

  const getFixtureCount = (entry: string) =>
    mapFixtureList([entry], masterDataAndMaps).length

  const entries = [
    ...presets.map(preset => getChannelMappingEntry(preset.channels)),
    // custom channels and combinations that are already selected
    ...value.filter(entry => parseChannelMappingEntry(entry)),
  ]
    .filter((entry, index, array) => array.indexOf(entry) === index)
    .filter(
      entry =>
        isEntrySelected(entry) ||
        (getFixtureCount(entry) > 0 && isEntryAllowed(entry))
    )

  const draftEntry = getChannelMappingEntry(draft)
  const draftCount = draft.length ? getFixtureCount(draftEntry) : 0

  const channelEntries: Array<SelectEntry<string | undefined>> = [
    {
      value: undefined,
      label: draft.length
        ? `${getChannelMappingLabel(draftEntry)} – ${draftCount} fixture${
            draftCount === 1 ? '' : 's'
          }`
        : 'Select channels…',
    },
    // only channels that still match at least one fixture with the draft
    ...usedChannels
      .filter(
        channel =>
          !draft.includes(channel) &&
          getFixtureCount(getChannelMappingEntry([...draft, channel])) > 0
      )
      .map(channel => ({
        value: channel,
        label: (draft.length ? '+ ' : '') + channel.toUpperCase(),
      })),
  ]

  const addDraftChannel = (channel: string | undefined) => {
    if (channel) setDraft([...draft, channel])
  }
  const canAdd =
    draftCount > 0 && !isEntrySelected(draftEntry) && isEntryAllowed(draftEntry)

  const addDraft = (event: unknown) => {
    onEntryClick(event, draftEntry)
    setDraft([])
  }

  return (
    <div className={listClassName}>
      <div className={builder}>
        <Select
          entries={channelEntries}
          value={undefined}
          onChange={addDraftChannel}
          className={channelSelect}
          aria-label="Channel combination"
        />
        {draft.length > 0 && (
          <Button
            className={builderButton}
            icon={iconClose}
            iconColor={iconShade(0)}
            onClick={() => setDraft([])}
            title="Clear channel combination"
            ariaLabel="Clear channel combination"
            transparent
          />
        )}
        <Button
          className={builderButton}
          icon={iconAdd}
          iconColor={iconShade(0)}
          disabled={!canAdd}
          onClick={addDraft}
          title="Add channel combination"
          ariaLabel="Add channel combination"
        >
          Add
        </Button>
      </div>
      {entries.map(entry => (
        <Button<string>
          key={entry}
          className={entryClassName}
          active={isEntrySelected(entry)}
          block
          onClick={onEntryClick}
          onClickArg={entry}
        >
          {`${getChannelMappingLabel(entry)} [${getFixtureCount(entry)}]`}
        </Button>
      ))}
    </div>
  )
}
