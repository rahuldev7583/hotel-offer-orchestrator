import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 3000,
  temporalAddress: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  supplierADown: process.env.SUPPLIER_A_DOWN === 'true',
  supplierBDown: process.env.SUPPLIER_B_DOWN === 'true',
  supplierBaseUrl: process.env.SUPPLIER_BASE_URL || 'http://localhost:3000',
};
