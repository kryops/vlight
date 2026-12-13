import { css } from '@linaria/core'
import {
  PropsWithChildren,
  ReactElement,
  useEffect,
  useId,
  useRef,
} from 'react'

import { Icon } from '../icons/icon'
import {
  baseline,
  primaryShade,
  errorShade,
  successShade,
  baselinePx,
  iconShade,
  textShade,
  backgroundColor,
} from '../styles'
import { cx } from '../../util/styles'
import { Clickable } from '../components/clickable'
import { iconOn } from '../icons'
import { ErrorBoundary } from '../../util/error-boundary'
import { HotkeyContext, useHotkey } from '../../hooks/hotkey'

const widget = css`
  position: relative;
  flex: 1 1 auto;
  max-width: calc(100% - ${baselinePx * 2}px);
  border: 1px solid ${primaryShade(2)};
  margin: ${baselinePx}px;
`
const section = css`
  display: flex;
  padding: ${baseline()};
`

const widgetTitle = css`
  display: flex;
  font-size: 0.85rem;

  & > :first-child {
    flex-grow: 1;
  }
`

const titleContainer = css`
  min-width: 0;
`

const titleLink = css`
  display: block;
  /* larger click target without affecting the layout */
  padding: ${baseline(2)} 0;
  margin: ${baseline(-2)} 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`

const titleSideContainer = css`
  margin-left: auto;
  padding-left: ${baseline(2)};
`

const widgetTurnedOff = css`
  position: relative;
  border-style: dotted;
  opacity: 0.85;
`

const widgetTurnedOn = css`
  border-color: ${primaryShade(0)};
  background: ${primaryShade(3)};
`

const widgetWithHotkeys = css`
  outline-style: dashed;
  outline-color: ${iconShade(0)};
  outline-width: 1px;
`

const widgetIndicator = css`
  margin: ${baseline(-1.5)} ${baseline(1)};
`

const bottomLine = css`
  height: ${baseline(0.75)};
  margin-top: ${baseline(-0.75)};
`

const cornerLabelStyle = css`
  position: absolute;
  top: -${baseline()};
  left: -${baseline()};
  font-size: 0.8rem;
  color: ${textShade(1)};
  opacity: 0.85;
  background-color: ${backgroundColor};
  padding-right: ${baseline(0.5)};
  pointer-events: none;
`

export interface WidgetProps {
  /** SVG path of the icon to display next to the title. */
  icon?: string

  /**
   * Widget title, displayed at the top.
   */
  title?: string | ReactElement

  /**
   * Displayed to the right of the {@link title}.
   */
  titleSide?: string | ReactElement

  /**
   * Short label to display in a corner
   */
  cornerLabel?: string | ReactElement

  onTitleClick?: () => void

  /**
   * Controls whether the widget is currently turned on.
   *
   * - `true`: turned on
   * - `false`: turned off
   * - `undefined`: cannot be turned on or off
   */
  turnedOn?: boolean

  /**
   * Controls whether keyboard hotkeys inside the widget are active.
   */
  hotkeysActive?: boolean

  /**
   * If set, displays a line with the given color to the bottom of the widget.
   */
  bottomLineColor?: string

  className?: string

  /**
   * CSS class name applied to the container that wraps this component's children.
   */
  contentClassName?: string

  /**
   * Maximum width of the title (CSS value).
   * Longer titles are truncated instead of widening the widget.
   *
   * Defaults to {@link defaultWidgetTitleWidth}.
   */
  titleMaxWidth?: string
}

export type WidgetPassthrough = Pick<
  WidgetProps,
  'hotkeysActive' | 'cornerLabel'
>

/** Maximum title width for most widgets. */
export const defaultWidgetTitleWidth = baseline(64)

/** Maximum title width for widgets with narrow content. */
export const narrowWidgetTitleWidth = baseline(24)

/**
 * Generic widget component.
 */
export function Widget({
  icon,
  title,
  titleSide,
  cornerLabel,
  onTitleClick,
  turnedOn,
  hotkeysActive,
  bottomLineColor,
  className,
  contentClassName,
  titleMaxWidth = defaultWidgetTitleWidth,
  children,
}: PropsWithChildren<WidgetProps>) {
  const stateClassName = turnedOn ? widgetTurnedOn : widgetTurnedOff

  useHotkey(
    'Space',
    event => {
      onTitleClick?.()
      event.preventDefault()
    },
    { forceActive: hotkeysActive }
  )

  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (hotkeysActive) {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [hotkeysActive])

  return (
    <HotkeyContext value={!!hotkeysActive}>
      <div
        ref={ref}
        role={title ? 'region' : undefined}
        aria-labelledby={title ? titleId : undefined}
        className={cx(
          widget,
          className,
          turnedOn !== undefined && stateClassName,
          hotkeysActive && widgetWithHotkeys
        )}
      >
        {cornerLabel && <div className={cornerLabelStyle}>{cornerLabel}</div>}
        {(icon || title || titleSide || turnedOn !== undefined) && (
          <div className={cx(section, widgetTitle)}>
            <div className={titleContainer} style={{ maxWidth: titleMaxWidth }}>
              <Clickable
                onClick={onTitleClick}
                aria-pressed={onTitleClick ? turnedOn : undefined}
                className={titleLink}
                title={typeof title === 'string' ? title : undefined}
              >
                {icon && (
                  <Icon
                    icon={icon}
                    color={
                      turnedOn
                        ? successShade(0)
                        : turnedOn === false
                          ? errorShade(0)
                          : iconShade(1)
                    }
                    inline
                  />
                )}
                {icon && ' '}
                {title && <span id={titleId}>{title}</span>}
                {turnedOn !== undefined && icon === undefined && (
                  <Icon
                    icon={iconOn}
                    color={turnedOn ? successShade(0) : errorShade(0)}
                    className={widgetIndicator}
                    inline
                    padding
                  />
                )}
              </Clickable>
            </div>
            {titleSide && <div className={titleSideContainer}>{titleSide}</div>}
          </div>
        )}
        <div className={cx(section, contentClassName)}>
          <ErrorBoundary>{children}</ErrorBoundary>
        </div>
        {bottomLineColor && (
          <div className={bottomLine} style={{ background: bottomLineColor }} />
        )}
      </div>
    </HotkeyContext>
  )
}
