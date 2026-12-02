import { Context } from '@temporalio/activity';
import { redis } from '../redis/client';
import { HotelOffer } from '../types/hotel';

const TTL_SECONDS = 10 * 60;

export const saveHotelsToRedis = async (city: string, hotels: HotelOffer[]): Promise<void> => {
  const log = Context.current().log;
  const priceKey = `hotels:${city}:byPrice`;
  const dataKey = `hotels:${city}:data`;

  const pipeline = redis.multi().del(priceKey, dataKey);

  for (const hotel of hotels) {
    const member = hotel.name.trim().toLowerCase();
    pipeline.zadd(priceKey, hotel.price, member);
    pipeline.hset(dataKey, member, JSON.stringify(hotel));
  }
  pipeline.expire(priceKey, TTL_SECONDS).expire(dataKey, TTL_SECONDS);

  try {
    const results = await pipeline.exec();
    const failed = results?.find(([err]) => err);

    if (failed) throw failed[0];
    log.info(`Saved ${hotels.length} hotels to Redis`, { city, ttlSeconds: TTL_SECONDS });

  } catch (error) {
    log.error('Failed to save hotels to Redis', { city, error: String(error) });
    throw error;
  }
}

export const queryHotelsFromRedis = async (city: string, min?: number, max?: number): Promise<HotelOffer[]> => {
  const log = Context.current().log;

  try {

    const members = await redis.zrangebyscore(`hotels:${city}:byPrice`, min ?? '-inf', max ?? '+inf');
    if (members.length === 0) {
      log.info('No hotels in Redis for filter', { city, min, max });
      return [];
    }

    const values = await redis.hmget(`hotels:${city}:data`, ...members);
    const hotels = values
      .filter((v): v is string => v !== null)
      .map((v) => JSON.parse(v) as HotelOffer)
      .sort((a, b) => a.price - b.price);

    log.info(`Queried ${hotels.length} hotels from Redis`, { city, min, max });
    return hotels;
  } catch (error) {
    log.error('Failed to query hotels from Redis', { city, min, max, error: String(error) });
    throw error;
  }
}
