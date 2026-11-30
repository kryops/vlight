import { FaderHotkeys } from '../../../hooks/fader-hotkeys'
import { cx } from '../../../util/styles'
import { centeredText, smallText } from '../../css/basic-styles'
import { Icon } from '../../icons/icon'

import { Fader } from './fader'

export interface FaderWithContainerProps {
  /** The current fader value. */
  value: number

  /** Minimum value. Defaults to 0. */
  min?: number

  /** Maximum value. Defaults to 100. */
  max?: number

  /** Step size. If set, rounds the value accordingly. */
  step?: number

  /**
   * If set, the fader uses a quadratic scale with the given exponent
   * instead of a linear scale.
   */
  quadraticScale?: number

  /** Primary label. */
  label?: string

  /** Secondary label displayed below the primary one. */
  subLabel?: string

  /** Tooltip for the secondary label. Defaults to the {@link subLabel}. */
  subLabelTitle?: string

  /** Label displayed at the bottom of the fader. */
  bottomLabel?: string

  /** Icon displayed at the bottom of the fader. */
  bottomIcon?: string
  /** Tooltip for the bottom icon. */
  bottomIconTitle?: string
  onBottomIconClick?: () => any

  /** Keys to move the fader up and down while they are held. */
  hotkeys?: FaderHotkeys

  className?: string
  faderClassName?: string

  onChange: (value: number) => void
}

/**
 * A fader with an additional label and/or icon at the bottom.
 */
export const FaderWithContainer = ({
  bottomLabel,
  bottomIcon,
  bottomIconTitle,
  onBottomIconClick,
  className,
  faderClassName,
  ...passThrough
}: FaderWithContainerProps) => {
  return (
    <div className={cx(centeredText, className)}>
      <Fader {...passThrough} className={faderClassName} />
      {bottomLabel && <div className={smallText}>{bottomLabel}</div>}
      {bottomIcon && (
        <Icon
          title={bottomIconTitle}
          icon={bottomIcon}
          hoverable
          inline
          padding
          onClick={onBottomIconClick}
        />
      )}
    </div>
  )
}
