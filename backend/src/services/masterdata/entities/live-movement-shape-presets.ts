import { registerMasterDataEntity } from '../registry'

export function init(): void {
  registerMasterDataEntity('liveMovementShapePresets', {
    global: true,
  })
}
