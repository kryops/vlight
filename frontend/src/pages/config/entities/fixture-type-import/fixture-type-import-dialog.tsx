import { useEffect, useState } from 'react'
import { css } from '@linaria/core'
import { FixtureType } from '@vlight/types'

import { showDialogWithReturnValue } from '../../../../ui/overlays/dialog'
import { buttonCancel } from '../../../../ui/overlays/buttons'
import { TextInput } from '../../../../ui/forms/typed-input'
import { Button } from '../../../../ui/buttons/button'
import { Icon } from '../../../../ui/icons/icon'
import { iconLoading } from '../../../../ui/icons'
import { baseline, errorShade, iconShade } from '../../../../ui/styles'
import { cx } from '../../../../util/styles'
import { openEntityEditor } from '../editors'

import {
  QlcFixtureDefinition,
  QlcFixtureEntry,
  convertQlcFixtureMode,
  getQlcModeLabel,
  loadQlcFixtureDefinition,
  loadQlcFixtureIndex,
  searchQlcFixtures,
} from './qlc-fixture-library'

const maxResults = 20

const container = css`
  width: 40rem;
  max-width: 100%;
`

const searchInput = css`
  && {
    display: block;
    box-sizing: border-box;
    width: 100%;
  }
`

const list = css`
  list-style: none;
  margin: ${baseline(2)} 0 0;
  padding: 0;
`

const listEntry = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${baseline()};
  padding: ${baseline()} 0;
  border-bottom: 1px solid ${iconShade(3)};
`

const entryName = css`
  flex: 1 1 auto;
  min-width: 12rem;
`

const info = css`
  margin: ${baseline(2)} 0 0;
  font-size: 0.8rem;
`

const errorInfo = css`
  color: ${errorShade(0)};
`

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

interface FixtureMatchProps {
  entry: QlcFixtureEntry
  onSelect: (fixtureType: Omit<FixtureType, 'id'>) => void
}

/**
 * Search result entry with a button for each mode of the fixture.
 *
 * Loads the fixture definition when displayed.
 */
function FixtureMatch({ entry, onSelect }: FixtureMatchProps) {
  const [definition, setDefinition] = useState<QlcFixtureDefinition>()
  const [error, setError] = useState<string>()

  useEffect(() => {
    let cancelled = false
    loadQlcFixtureDefinition(entry).then(
      result => {
        if (!cancelled) setDefinition(result)
      },
      (loadError: unknown) => {
        if (!cancelled) setError(errorMessage(loadError))
      }
    )
    return () => {
      cancelled = true
    }
  }, [entry])

  const name = `${entry.manufacturer} ${entry.model}`

  return (
    <li className={listEntry} aria-label={name}>
      <span className={entryName}>{name}</span>
      {error && <span className={errorInfo}>{error}</span>}
      {!definition && !error && <Icon icon={iconLoading} inline />}
      {definition?.modes
        .filter(mode => mode.channels.length > 0)
        .map((mode, index) => (
          <Button
            key={index}
            title={mode.name}
            onClick={() => onSelect(convertQlcFixtureMode(definition, mode))}
          >
            {getQlcModeLabel(mode)}
          </Button>
        ))}
    </li>
  )
}

interface FixtureTypeImportProps {
  onSelect: (fixtureType: Omit<FixtureType, 'id'>) => void
}

/**
 * Searches the QLC+ fixture library for a fixture type to import.
 */
function FixtureTypeImport({ onSelect }: FixtureTypeImportProps) {
  const [query, setQuery] = useState<string>()
  const [index, setIndex] = useState<QlcFixtureEntry[]>()
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    loadQlcFixtureIndex().then(
      result => {
        if (!cancelled) setIndex(result)
      },
      (loadError: unknown) => {
        if (!cancelled) setError(errorMessage(loadError))
      }
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const retry = () => {
    setError(undefined)
    setAttempt(attempt + 1)
  }

  const matches = index ? searchQlcFixtures(index, query ?? '') : []

  return (
    <div className={container}>
      <TextInput
        value={query}
        onChange={setQuery}
        placeholder="Search manufacturer and model"
        aria-label="Search fixtures"
        autoFocus
        className={searchInput}
      />
      {error && (
        <p className={cx(info, errorInfo)}>
          Loading the fixture library failed: {error}{' '}
          <Button onClick={retry}>Retry</Button>
        </p>
      )}
      {!index && !error && (
        <p className={info}>
          <Icon icon={iconLoading} inline /> Loading fixture library…
        </p>
      )}
      {index && query && matches.length === 0 && (
        <p className={info}>No matching fixtures.</p>
      )}
      <ul className={list}>
        {matches.slice(0, maxResults).map(entry => (
          <FixtureMatch key={entry.path} entry={entry} onSelect={onSelect} />
        ))}
      </ul>
      {matches.length > maxResults && (
        <p className={info}>
          {matches.length - maxResults} more matches - refine the search.
        </p>
      )}
      <p className={info}>
        Fixture definitions from the{' '}
        <a
          href="https://github.com/mcallegari/qlcplus/tree/master/resources/fixtures"
          target="_blank"
          rel="noreferrer"
        >
          QLC+ fixture library
        </a>
        . Imported channel names and states can be adjusted before saving.
      </p>
    </div>
  )
}

/**
 * Opens a dialog to search for a fixture type in the QLC+ fixture library.
 *
 * Selecting a mode opens the editor for a new fixture type, pre-filled with
 * the converted mapping and channel states.
 */
export async function openFixtureTypeImport(): Promise<void> {
  const fixtureType = await showDialogWithReturnValue<Omit<FixtureType, 'id'>>(
    (onChange, close) => (
      <FixtureTypeImport
        onSelect={result => {
          onChange(result)
          close(true)
        }}
      />
    ),
    [buttonCancel],
    { title: 'Import Fixture Type', showCloseButton: true }
  )
  if (fixtureType) {
    await openEntityEditor('fixtureTypes', { id: '', ...fixtureType })
  }
}
