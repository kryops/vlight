import {
  FixtureBorderStyle,
  FixtureChannelState,
  FixtureShape,
  FixtureType,
} from '@vlight/types'
import { ChannelType, defaultMasterDependentChannels } from '@vlight/controls'

/**
 * Access to the fixture definitions of the QLC+ fixture library
 * (https://github.com/mcallegari/qlcplus, Apache License 2.0),
 * loaded live from GitHub.
 */

const libraryBaseUrl =
  'https://raw.githubusercontent.com/mcallegari/qlcplus/master/resources/fixtures/'

/** An entry of the library's index. */
export interface QlcFixtureEntry {
  manufacturer: string
  model: string
  /** Path of the definition file, relative to the library root. */
  path: string
}

interface QlcCapability {
  min: number
  name: string
}

interface QlcChannel {
  name: string
  preset?: string
  group?: string
  byte: number
  colour?: string
  capabilities: QlcCapability[]
}

/** A mode (channel layout) of a fixture definition. */
export interface QlcFixtureMode {
  name: string
  /** Channel names, referencing {@link QlcFixtureDefinition.channels}. */
  channels: string[]
}

/** A parsed fixture definition. */
export interface QlcFixtureDefinition {
  manufacturer: string
  model: string
  type: string
  channels: Map<string, QlcChannel>
  modes: QlcFixtureMode[]
}

function childElements(parent: Element, name: string): Element[] {
  return Array.from(parent.children).filter(child => child.localName === name)
}

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) {
    throw new Error('Invalid XML')
  }
  return doc
}

async function fetchText(path: string): Promise<string> {
  const response = await fetch(libraryBaseUrl + path)
  if (!response.ok) {
    throw new Error(`Loading failed (HTTP ${response.status})`)
  }
  return response.text()
}

let indexPromise: Promise<QlcFixtureEntry[]> | undefined

/**
 * Loads the library's index of all fixtures.
 *
 * The result is cached; failed requests are retried on the next call.
 */
export function loadQlcFixtureIndex(): Promise<QlcFixtureEntry[]> {
  if (indexPromise) return indexPromise
  indexPromise = fetchText('FixturesMap.xml')
    .then(text => {
      const root = parseXml(text).documentElement
      return childElements(root, 'M').flatMap(manufacturer => {
        const manufacturerName = manufacturer.getAttribute('n') ?? ''
        return childElements(manufacturer, 'F').map(fixture => ({
          manufacturer: manufacturerName,
          model: fixture.getAttribute('m') ?? '',
          path: `${encodeURIComponent(manufacturerName)}/${encodeURIComponent(
            fixture.getAttribute('n') ?? ''
          )}.qxf`,
        }))
      })
    })
    .catch((error: unknown) => {
      indexPromise = undefined
      throw error
    })
  return indexPromise
}

/**
 * Returns the index entries whose manufacturer and model contain all words of the query.
 */
export function searchQlcFixtures(
  index: QlcFixtureEntry[],
  query: string
): QlcFixtureEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return index.filter(entry => {
    const text = `${entry.manufacturer} ${entry.model}`.toLowerCase()
    return words.every(word => text.includes(word))
  })
}

const definitionPromises = new Map<string, Promise<QlcFixtureDefinition>>()

/**
 * Loads and parses the definition of a fixture.
 *
 * The result is cached; failed requests are retried on the next call.
 */
export function loadQlcFixtureDefinition(
  entry: QlcFixtureEntry
): Promise<QlcFixtureDefinition> {
  let promise = definitionPromises.get(entry.path)
  if (!promise) {
    promise = fetchText(entry.path)
      .then(parseQlcFixtureDefinition)
      .catch((error: unknown) => {
        definitionPromises.delete(entry.path)
        throw error
      })
    definitionPromises.set(entry.path, promise)
  }
  return promise
}

function parseQlcFixtureDefinition(text: string): QlcFixtureDefinition {
  const root = parseXml(text).documentElement
  const childText = (name: string) =>
    childElements(root, name)[0]?.textContent?.trim() ?? ''

  const channels = new Map<string, QlcChannel>()
  for (const channel of childElements(root, 'Channel')) {
    const name = channel.getAttribute('Name') ?? ''
    const group = childElements(channel, 'Group')[0]
    channels.set(name, {
      name,
      preset: channel.getAttribute('Preset') ?? undefined,
      group: group?.textContent?.trim(),
      byte: Number(group?.getAttribute('Byte') ?? 0),
      colour: childElements(channel, 'Colour')[0]?.textContent?.trim(),
      capabilities: childElements(channel, 'Capability').map(capability => ({
        min: Number(capability.getAttribute('Min') ?? 0),
        name: capability.textContent?.trim() ?? '',
      })),
    })
  }

  const modes = childElements(root, 'Mode').map(mode => ({
    name: mode.getAttribute('Name') ?? '',
    channels: childElements(mode, 'Channel')
      .sort(
        (a, b) =>
          Number(a.getAttribute('Number')) - Number(b.getAttribute('Number'))
      )
      .map(channel => channel.textContent?.trim() ?? ''),
  }))

  return {
    manufacturer: childText('Manufacturer'),
    model: childText('Model'),
    type: childText('Type'),
    channels,
    modes,
  }
}

const colorChannelTypes: Record<string, string> = {
  Red: ChannelType.Red,
  Green: ChannelType.Green,
  Blue: ChannelType.Blue,
  White: ChannelType.White,
  Amber: ChannelType.Amber,
  UV: ChannelType.UV,
  Lime: 'l',
  Cyan: 'c',
  Magenta: 'mg',
  Yellow: 'y',
  Indigo: 'in',
}

const presetChannelTypes: Record<string, string> = {
  PositionPan: ChannelType.Pan,
  PositionPanFine: ChannelType.PanFine,
  PositionTilt: ChannelType.Tilt,
  PositionTiltFine: ChannelType.TiltFine,
  IntensityMasterDimmer: ChannelType.Master,
  IntensityDimmer: ChannelType.Master,
  IntensityMasterDimmerFine: 'mf',
  IntensityDimmerFine: 'mf',
  ShutterStrobeSlowFast: 'str',
  ShutterStrobeFastSlow: 'str',
  SpeedPanTiltFastSlow: 'mvspeed',
  SpeedPanTiltSlowFast: 'mvspeed',
  BeamZoomSmallBig: 'zoom',
  BeamZoomBigSmall: 'zoom',
  BeamZoomFine: 'zoomf',
  BeamFocusNearFar: 'focus',
  BeamFocusFarNear: 'focus',
  BeamFocusFine: 'focusf',
  ShutterIrisMinToMax: 'iris',
  ShutterIrisMaxToMin: 'iris',
  ShutterIrisFine: 'irisf',
  ColorMacro: 'col',
  ColorWheel: 'col',
  ColorWheelFine: 'colf',
  GoboWheel: 'gobo',
  GoboIndex: 'goborot',
  GoboWheelFine: 'gobof',
  GoboIndexFine: 'goborotf',
  PrismRotationSlowFast: 'prismrot',
  PrismRotationFastSlow: 'prismrot',
  ColorCTOMixer: 'cto',
  ColorCTBMixer: 'ctb',
  ColorCTCMixer: 'ctc',
  IntensityHue: 'hue',
  IntensitySaturation: 'sat',
  IntensityValue: 'val',
  IntensityLightness: 'lig',
  NoFunction: 'none',
}

/** Channel types that may appear multiple times, e.g. for multiple segments. */
const repeatableChannelTypes = new Set<string>([
  ChannelType.Master,
  'mf',
  ...Object.values(colorChannelTypes).flatMap(type => [type, `${type}f`]),
])

/** Channel types derived from words in the channel name, in order of precedence. */
const nameKeywordChannelTypes: Array<[RegExp, string]> = [
  [/reset/i, 'reset'],
  [/macro/i, 'macro'],
  [/program|auto|show/i, 'prog'],
  [/(pan|tilt|move).*speed|speed.*(pan|tilt)/i, 'mvspeed'],
  [/zoom/i, 'zoom'],
  [/focus/i, 'focus'],
  [/iris/i, 'iris'],
  [/frost/i, 'frost'],
  [/prism/i, 'prism'],
  [/gobo/i, 'gobo'],
  [/colou?r/i, 'col'],
  [/strobe|shutter/i, 'str'],
  [/speed/i, 'speed'],
  [/effect|fx/i, 'eff'],
  [/function|control|mode/i, 'fn'],
]

function getNameChannelType(name: string): string {
  for (const [pattern, type] of nameKeywordChannelTypes) {
    if (pattern.test(name)) return type
  }
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 8) || 'ch'
  )
}

function getChannelType(channel: QlcChannel | undefined, name: string): string {
  if (!channel) return getNameChannelType(name)

  const fineSuffix = channel.byte === 1 ? 'f' : ''
  const preset = channel.preset
  if (preset) {
    const colorMatch = /^Intensity(\w+?)(Fine)?$/.exec(preset)
    const color = colorMatch && colorChannelTypes[colorMatch[1]]
    if (color) return color + (colorMatch[2] ? 'f' : '')
    if (presetChannelTypes[preset]) return presetChannelTypes[preset]
  }

  switch (channel.group) {
    case 'Pan':
      return fineSuffix ? ChannelType.PanFine : ChannelType.Pan
    case 'Tilt':
      return fineSuffix ? ChannelType.TiltFine : ChannelType.Tilt
    case 'Intensity': {
      const color = channel.colour && colorChannelTypes[channel.colour]
      if (color) return color + fineSuffix
      if (/dimmer|master|intensity/i.test(channel.name)) {
        return fineSuffix ? 'mf' : ChannelType.Master
      }
      break
    }
    case 'Colour':
      return /speed/i.test(channel.name) ? 'colspeed' : 'col' + fineSuffix
    case 'Gobo':
      return /rot|index/i.test(channel.name)
        ? 'goborot' + fineSuffix
        : 'gobo' + fineSuffix
    case 'Prism':
      return /rot/i.test(channel.name) ? 'prismrot' : 'prism'
    case 'Shutter':
      return /iris/i.test(channel.name) ? 'iris' : 'str'
  }
  return getNameChannelType(channel.name) + fineSuffix
}

/**
 * Shortens a capability description to be displayed on a fader,
 * e.g. "Strobe effect with increasing speed" -> "Strobe effect".
 */
export function shortenStateName(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (
    /^(no function|no effect|nothing|none|not used|unused|reserved)\b/i.test(
      normalized
    )
  ) {
    return '–'
  }

  if (/^(with )?increasing speed$/i.test(normalized)) return 'Slow→fast'
  if (/^(with )?decreasing speed$/i.test(normalized)) return 'Fast→slow'

  const shortened = normalized
    .replace(/\s+effects?\b/gi, '')
    .replace(/\s*[(,-]?\s*(with )?(increasing|decreasing) speed\)?/gi, '')
    .replace(
      /\s*[(,-]?\s*(from )?(slow|fast)\s*(to|->|>|→|-)\s*(fast|slow)\)?/gi,
      ''
    )
    .replace(/\b(counter[ -]?clockwise|ccw)\b/gi, '←')
    .replace(/\b(clockwise|cw)\b/gi, '→')
    .replace(/\s+/g, ' ')
    .trim()

  const result = shortened || normalized
  return result.charAt(0).toUpperCase() + result.slice(1)
}

function getChannelStates(
  channel: QlcChannel | undefined
): FixtureChannelState[] | undefined {
  if (!channel || channel.capabilities.length < 2) return undefined

  const states: FixtureChannelState[] = []
  for (const capability of [...channel.capabilities].sort(
    (a, b) => a.min - b.min
  )) {
    const name = shortenStateName(capability.name)
    if (!name || states.at(-1)?.name === name) continue
    if (states.at(-1)?.value === capability.min) continue
    states.push({ value: capability.min, name })
  }
  return states.length >= 2 ? states : undefined
}

function getShape(type: string): {
  shape: FixtureShape
  border: FixtureBorderStyle
  xSize?: number
  ySize?: number
} {
  switch (type) {
    case 'Moving Head':
      return { shape: 'circle', border: 'dotted', xSize: 8, ySize: 8 }
    case 'Scanner':
      return { shape: 'square', border: 'dotted' }
    case 'LED Bar (Beams)':
    case 'LED Bar (Pixels)':
      return { shape: 'square', border: 'solid', xSize: 15, ySize: 4 }
    case 'Strobe':
    case 'Smoke':
    case 'Hazer':
    case 'Fan':
      return { shape: 'square', border: 'solid' }
    case 'Dimmer':
      return { shape: 'circle', border: 'dashed' }
    default:
      return { shape: 'circle', border: 'solid' }
  }
}

/**
 * Converts a mode of a fixture definition into a new vLight fixture type (without ID).
 *
 * - Channels are mapped to the special channel types where possible,
 *   other channel types are derived from the channel names.
 *   Only master and color channels may appear multiple times (segments),
 *   other repeated channel types are numbered.
 * - Capabilities are converted into channel states.
 * - Master-dependent channels are set if the fixture has color channels
 *   other than the default ones.
 */
export function convertQlcFixtureMode(
  definition: QlcFixtureDefinition,
  mode: QlcFixtureMode
): Omit<FixtureType, 'id'> {
  const counts = new Map<string, number>()
  const channelStates: Record<string, FixtureChannelState[]> = {}

  const mapping = mode.channels.map(channelName => {
    const channel = definition.channels.get(channelName)
    let type = getChannelType(channel, channelName)

    if (!repeatableChannelTypes.has(type)) {
      const count = (counts.get(type) ?? 0) + 1
      counts.set(type, count)
      if (count > 1) type += count
    }

    const states = getChannelStates(channel)
    if (states && !channelStates[type] && !repeatableChannelTypes.has(type)) {
      channelStates[type] = states
    }
    return type
  })

  const colorChannels = [...new Set(mapping)].filter(
    type =>
      repeatableChannelTypes.has(type) &&
      type !== ChannelType.Master &&
      type !== 'mf'
  )
  const hasCustomColorChannels = colorChannels.some(
    type => !defaultMasterDependentChannels.includes(type as ChannelType)
  )

  return {
    name: `${definition.manufacturer} ${definition.model} ${mapping.length}ch`,
    mapping,
    ...(hasCustomColorChannels
      ? { masterDependentChannels: colorChannels }
      : {}),
    ...(Object.keys(channelStates).length ? { channelStates } : {}),
    ...getShape(definition.type),
  }
}

/** Button label of a mode, e.g. "16ch". */
export function getQlcModeLabel(mode: QlcFixtureMode): string {
  return `${mode.channels.length}ch`
}
