// The key two names share when they are the same words in another order or another case style (shippingCost, cost_shipping).
import { snakeName } from '../shared/snakeName.mjs';
export function wordKey(name) {
  return snakeName(name).split('_').filter(Boolean).sort().join('_');
}
