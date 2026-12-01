import { RouteEntry } from '../../types'
import { inputDevicePageRoute } from '../../routes'

import InputDevicePage from './input-device-page'

export const inputDevicePageEntry: RouteEntry = {
  route: inputDevicePageRoute(),
  page: InputDevicePage,
}
