import { proxyActivities } from '@temporalio/workflow';
import type * as activities from '../activities';
import type { HotelOffer } from '../types/hotel';

const { fetchSupplierA, fetchSupplierB, dedupeBestOffers } = proxyActivities<typeof activities>({
  startToCloseTimeout: '10 seconds',
  retry: {
    maximumAttempts: 3,
    initialInterval: '1 second',
    backoffCoefficient: 2,
  },
});

const hotelOffersWorkflow = async ({ city }: { city: string }): Promise<HotelOffer[]> => {
  const [supplierA, supplierB] = await Promise.all([fetchSupplierA(city), fetchSupplierB(city)]);
  return dedupeBestOffers(supplierA, supplierB);
}

export default hotelOffersWorkflow;
