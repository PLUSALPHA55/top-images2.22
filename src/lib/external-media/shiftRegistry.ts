import { postShiftToDaysNavi } from './daysnavi/shift'
import { postShiftToEstedama } from './estedama/shift'

export const shiftPosters: Record<
  string,
  (payload: { shopId: string; shiftId: string }) => Promise<void>
> = {
  daysnavi: postShiftToDaysNavi,
  estedama: postShiftToEstedama,
}
