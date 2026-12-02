import { Context } from '@temporalio/activity';
import { Hotel, HotelOffer } from '../types/hotel';


export async function dedupeBestOffers(supplierA: Hotel[], supplierB: Hotel[]): Promise<HotelOffer[]> {
  const best = new Map<string, HotelOffer>();

  const add = (hotels: Hotel[], supplier: string) => {
    for (const h of hotels) {
      const key = h.name.trim().toLowerCase();
      const current = best.get(key);
      if (!current || h.price < current.price) {
        best.set(key, { name: h.name, price: h.price, supplier, commissionPct: h.commissionPct });
      }
    }
  };

  add(supplierA, 'Supplier A');
  add(supplierB, 'Supplier B');

  const result = [...best.values()];
  Context.current().log.info(`Deduped ${supplierA.length + supplierB.length} hotels into ${result.length} offers`);
  return result;
}
