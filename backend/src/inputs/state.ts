import { IdType, InputDeviceStatus } from '@vlight/types'

/**
 * Runtime status of all input devices.
 *
 * Kept separate from the input device logic so it can be accessed
 * by the API without circular imports.
 */
export const inputDeviceStatuses = new Map<IdType, InputDeviceStatus>()
