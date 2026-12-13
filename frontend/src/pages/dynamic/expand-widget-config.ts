import { mapFixtureList } from '@vlight/controls'
import { MasterDataWithMaps, WidgetConfig } from '@vlight/types'
import { isUnique } from '@vlight/utils'

/**
 * Expands a widget configuration into the configurations
 * of the individual widgets to be displayed.
 *
 * - Multi-ID widgets are split into one configuration per ID
 * - Fixture lists are resolved to the individual fixtures
 * - Combined widgets are kept as a single configuration
 */
export function expandWidgetConfig(
  widget: WidgetConfig,
  masterDataAndMaps: MasterDataWithMaps
): WidgetConfig[] {
  if (!('id' in widget)) return [widget]
  if ('combined' in widget && widget.combined) return [widget]

  if (widget.type === 'fixture') {
    const fixtureList = Array.isArray(widget.id) ? widget.id : [widget.id]
    return mapFixtureList(fixtureList, masterDataAndMaps)
      .filter(isUnique)
      .map(id => ({ ...widget, id }))
  }

  if (Array.isArray(widget.id)) {
    return widget.id.map(id => ({ ...widget, id }))
  }

  return [widget]
}
