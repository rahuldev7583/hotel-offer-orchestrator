import { log, proxyActivities } from '@temporalio/workflow';
import type * as activities from '../activities';
import type { HotelOffer } from '../types/hotel';

const { fetchSupplierA, fetchSupplierB, dedupeBestOffers, saveHotelsToRedis, queryHotelsFromRedis } = proxyActivities<typeof activities>({
  startToCloseTimeout: '10 seconds',
  retry: {
    maximumAttempts: 3,
    initialInterval: '1 second',
    backoffCoefficient: 2,
  },
});

interface HotelOffersInput {
  city: string;
  minPrice?: number;
  maxPrice?: number;
}

const hotelOffersWorkflow = async ({ city, minPrice, maxPrice }: HotelOffersInput): Promise<HotelOffer[]> => {
  const [resultA, resultB] = await Promise.allSettled([fetchSupplierA(city), fetchSupplierB(city)]);

  // Fail only if both suppliers failed; otherwise continue with the one that responded
  if (resultA.status === 'rejected' && resultB.status === 'rejected') {
    log.error('Both suppliers failed', { errorA: String(resultA.reason), errorB: String(resultB.reason) });
    throw resultA.reason;
  }
  if (resultA.status === 'rejected') log.warn('Supplier A failed, continuing with Supplier B only', { error: String(resultA.reason) });
  if (resultB.status === 'rejected') log.warn('Supplier B failed, continuing with Supplier A only', { error: String(resultB.reason) });

  const supplierA = resultA.status === 'fulfilled' ? resultA.value : [];
  const supplierB = resultB.status === 'fulfilled' ? resultB.value : [];
  const hotels = await dedupeBestOffers(supplierA, supplierB);

  if (hotels.length > 0) {
    await saveHotelsToRedis(city, hotels);
  }

  return queryHotelsFromRedis(city, minPrice, maxPrice);
}

export default hotelOffersWorkflow;
