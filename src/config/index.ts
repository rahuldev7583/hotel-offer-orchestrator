import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 3000,
  temporalAddress: process.env.TEMPORAL_ADDRESS || 'localhost:7233',
  supplierBaseUrl: process.env.SUPPLIER_BASE_URL || 'http://localhost:3000',
};
