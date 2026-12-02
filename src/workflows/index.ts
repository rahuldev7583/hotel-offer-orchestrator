import { proxyActivities } from '@temporalio/workflow';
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
  const [supplierA, supplierB] = await Promise.all([fetchSupplierA(city), fetchSupplierB(city)]);
  const hotels = await dedupeBestOffers(supplierA, supplierB);

  if (hotels.length > 0) {
    await saveHotelsToRedis(city, hotels);
  }

  return queryHotelsFromRedis(city, minPrice, maxPrice);
}

export default hotelOffersWorkflow;
