import { registerMasterDataEntity } from '../registry'

/** Position presets depend on the venue, so they are saved per project. */
export function init(): void {
  registerMasterDataEntity('positionPresets', {})
}
