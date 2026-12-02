import { Context } from '@temporalio/activity';
import { config } from '../config';
import { Hotel } from '../types/hotel';

async function fetchSupplier(path: string, label: string, city: string): Promise<Hotel[]> {
  const log = Context.current().log;
  const url = `${config.supplierBaseUrl}${path}?city=${encodeURIComponent(city)}`;

  log.info(`${label}: fetching hotels`, { url });
  const res = await fetch(url);
  if (!res.ok) {
    log.error(`${label}: request failed`, { status: res.status });
    throw new Error(`${label} responded with status ${res.status}`);
  }

  const hotels = (await res.json()) as Hotel[];
  log.info(`${label}: received ${hotels.length} hotels`);
  return hotels;
}

export function fetchSupplierA(city: string): Promise<Hotel[]> {
  return fetchSupplier('/api/supplierA/hotels', 'Supplier A', city);
}

export function fetchSupplierB(city: string): Promise<Hotel[]> {
  return fetchSupplier('/api/supplierB/hotels', 'Supplier B', city);
}
