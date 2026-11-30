import { GlobalSpeedSync } from '@vlight/types'
import {
  ensureGlobalSpeedFactor,
  formatGlobalSpeedFactor,
  getClosestGlobalSpeedFactor,
  getSyncedSpeed,
  globalSpeedFactorMaxExponent,
  globalSpeedFactorMinExponent,
} from '@vlight/controls'
import { ensureBetween } from '@vlight/utils'

import { useApiState } from '../../hooks/api'
import { FaderHotkeys } from '../../hooks/fader-hotkeys'
import { FaderWithContainer } from '../../ui/controls/fader/fader-with-container'
import { iconGlobalSpeed, iconTime } from '../../ui/icons'

/** Changes to the global speed sync and/or the local speed of a control. */
export interface SyncedSpeedChange extends GlobalSpeedSync {
  speed?: number
}

/** Range of a local speed fader (duration in seconds, `min` is the slowest). */
export interface SpeedRange {
  min: number
  max: number
}

/**
 * Returns the changes to toggle the global speed sync of a control.
 *
 * To prevent jumps in speed, the factor that is closest to the local speed is chosen
 * when turning the sync on, and the local speed is set to the effective speed
 * when turning it off.
 */
export function getGlobalSpeedSyncToggleChange(
  localSpeed: number,
  sync: GlobalSpeedSync,
  globalSpeed: number,
  { min, max }: SpeedRange
): SyncedSpeedChange {
  if (sync.globalSpeed) {
    return {
      globalSpeed: false,
      speed: ensureBetween(
        getSyncedSpeed(localSpeed, sync, globalSpeed),
        Math.min(min, max),
        Math.max(min, max)
      ),
    }
  }
  return {
    globalSpeed: true,
    globalSpeedFactor: getClosestGlobalSpeedFactor(localSpeed, globalSpeed),
  }
}

/** Returns the changes to multiply the speed of a control by the given factor. */
export function getMultipliedSpeedChange(
  localSpeed: number,
  sync: GlobalSpeedSync,
  multiplier: number,
  { min, max }: SpeedRange
): SyncedSpeedChange {
  if (sync.globalSpeed) {
    return {
      globalSpeedFactor: ensureGlobalSpeedFactor(
        (sync.globalSpeedFactor ?? 1) * multiplier
      ),
    }
  }
  return {
    speed: ensureBetween(
      localSpeed * multiplier,
      Math.min(min, max),
      Math.max(min, max)
    ),
  }
}

export interface SyncedSpeedFaderProps extends SpeedRange {
  /** The local speed of the control (duration in seconds). */
  speed: number
  sync: GlobalSpeedSync
  quadraticScale?: number
  hotkeys?: FaderHotkeys
  label?: string
  className?: string

  /**
   * Displays an icon at the bottom of the fader to toggle the global speed sync.
   */
  showToggle?: boolean

  onChange: (change: SyncedSpeedChange) => void
}

/**
 * Speed fader that controls the local speed of a control,
 * or the factor of the global speed when synced to it.
 */
export const SyncedSpeedFader = ({
  speed,
  sync,
  min,
  max,
  quadraticScale,
  hotkeys,
  label = 'Speed',
  className,
  showToggle,
  onChange,
}: SyncedSpeedFaderProps) => {
  const globalSpeed = useApiState('globalSpeed')
  const effectiveSpeed = getSyncedSpeed(speed, sync, globalSpeed)

  const toggle = () =>
    onChange(
      getGlobalSpeedSyncToggleChange(speed, sync, globalSpeed, { min, max })
    )

  const bottomIconProps = showToggle
    ? {
        bottomIcon: sync.globalSpeed ? iconGlobalSpeed : iconTime,
        bottomIconTitle: sync.globalSpeed
          ? 'Global speed (click for local speed)'
          : 'Local speed (click for global speed)',
        onBottomIconClick: toggle,
      }
    : {}

  if (sync.globalSpeed) {
    const factor = sync.globalSpeedFactor ?? 1
    return (
      <FaderWithContainer
        className={className}
        // fast at the top, like the local speed
        min={globalSpeedFactorMaxExponent}
        max={globalSpeedFactorMinExponent}
        step={1}
        value={Math.log2(factor)}
        onChange={exponent => onChange({ globalSpeedFactor: 2 ** exponent })}
        hotkeys={hotkeys}
        label={label}
        subLabel={formatGlobalSpeedFactor(factor)}
        subLabelTitle={`${formatGlobalSpeedFactor(factor)} global speed: ${effectiveSpeed.toFixed(2)}s`}
        {...bottomIconProps}
      />
    )
  }

  return (
    <FaderWithContainer
      className={className}
      min={min}
      max={max}
      quadraticScale={quadraticScale}
      value={speed}
      onChange={newSpeed => onChange({ speed: newSpeed })}
      hotkeys={hotkeys}
      label={label}
      subLabel={`${speed.toFixed(2)}s`}
      {...bottomIconProps}
    />
  )
}
