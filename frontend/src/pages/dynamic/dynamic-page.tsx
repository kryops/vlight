import { useParams } from 'react-router'
import { useState } from 'react'
import { DynamicPage as DynamicPageEntity, WidgetConfig } from '@vlight/types'
import { toArray } from '@vlight/utils'

import { useMasterDataAndMaps, useRawMasterData } from '../../hooks/api'
import { Grid } from '../../ui/containers/grid'
import { DynamicWidget } from '../../widgets/dynamic-widget'
import { Header } from '../../ui/containers/header'
import { iconClose, iconConfig, iconOk } from '../../ui/icons'
import { DynamicPageEditor } from '../config/entities/editors/dynamic-page-editor'
import { Button } from '../../ui/buttons/button'
import { centeredText } from '../../ui/css/basic-styles'
import {
  getHotkeyLabel,
  PageHotkeyContext,
  useNumberHotkey,
} from '../../hooks/hotkey'
import { editEntityWithCustomLogic } from '../config/entities/entity-ui-mapping'

import { expandWidgetConfig } from './expand-widget-config'

const widgetTypesWithoutHotkeys: Array<WidgetConfig['type']> = [
  'universe',
  'channels',
  'map',
]

/**
 * Displays a user-configured dynamic page with an ID given as route param.
 */
const DynamicPage = () => {
  const { id } = useParams<{ id: string }>()
  const masterDataAndMaps = useMasterDataAndMaps()
  const { masterData } = masterDataAndMaps
  const rawMasterData = useRawMasterData()
  const [editing, setEditing] = useState(false)
  const [editedPage, setEditedPage] = useState<DynamicPageEntity | null>(null)

  // reset the editing state when navigating to another page
  const [prevId, setPrevId] = useState(id)
  if (id !== prevId) {
    setPrevId(id)
    setEditing(false)
    setEditedPage(null)
  }

  const page = masterData.dynamicPages.find(p => p.id === id)
  const rawPage = rawMasterData.dynamicPages.find(p => p.id === id)

  const expandedRows = (page?.rows ?? []).map(row => ({
    ...row,
    widgets: row.widgets.flatMap(widget =>
      expandWidgetConfig(widget, masterDataAndMaps)
    ),
  }))
  const flatWidgets = expandedRows
    .flatMap(row => row.widgets)
    .filter(widget => !widgetTypesWithoutHotkeys.includes(widget.type))
  const activeHotkeyIndex = useNumberHotkey(flatWidgets.length)

  if (!page || !rawPage) return null

  const { headline } = page

  const cancelEditing = () => {
    setEditing(false)
    setEditedPage(null)
  }

  const save = () => {
    if (editedPage !== null) {
      editEntityWithCustomLogic('dynamicPages', editedPage)
    }
    cancelEditing()
  }

  const startEditing = () => setEditing(true)

  return (
    <PageHotkeyContext value={activeHotkeyIndex === null}>
      <Header
        rightContent={
          editing ? (
            <>
              <Button
                icon={iconClose}
                transparent
                onClick={cancelEditing}
                title="Cancel"
              />
              <Button icon={iconOk} title="Save" transparent onClick={save} />
            </>
          ) : (
            <Button
              icon={iconConfig}
              title="Edit"
              transparent
              onClick={startEditing}
            />
          )
        }
      >
        {headline}
      </Header>

      {editing ? (
        <>
          <DynamicPageEditor entry={rawPage} onChange={setEditedPage} inline />
          <br />
          <div className={centeredText}>
            <Button icon={iconOk} onClick={save}>
              Save
            </Button>
            <Button icon={iconClose} onClick={cancelEditing}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        expandedRows.map(({ headline, widgets }, index) => (
          <Grid
            key={index}
            headline={headline}
            cells={[
              {
                children: widgets.map((widget, index) => {
                  const hotkeyIndex = flatWidgets.indexOf(widget)
                  return (
                    <DynamicWidget
                      key={`${index}-${'id' in widget ? toArray(widget.id).join() : ''}`}
                      config={widget}
                      hotkeysActive={
                        hotkeyIndex !== -1 && hotkeyIndex === activeHotkeyIndex
                      }
                      cornerLabel={
                        hotkeyIndex !== -1
                          ? getHotkeyLabel(hotkeyIndex)
                          : undefined
                      }
                    />
                  )
                }),
              },
            ]}
          />
        ))
      )}
    </PageHotkeyContext>
  )
}

export default DynamicPage
