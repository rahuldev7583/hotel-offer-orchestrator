import { Hotel } from '../types/hotel';

export const supplierAHotels: Hotel[] = [
  // delhi: Holtin, Radison, Taj Palace overlap with supplier B
  { hotelId: 'a1', name: 'Holtin', price: 5000, city: 'delhi', commissionPct: 10 },
  { hotelId: 'a2', name: 'Radison', price: 5900, city: 'delhi', commissionPct: 12 },
  { hotelId: 'a3', name: 'Taj Palace', price: 9500, city: 'delhi', commissionPct: 15 },
  { hotelId: 'a4', name: 'Leela Inn', price: 7200, city: 'delhi', commissionPct: 11 },
  { hotelId: 'a5', name: 'Ibis Delhi', price: 3800, city: 'delhi', commissionPct: 8 },
  // mumbai
  { hotelId: 'a6', name: 'Sea View', price: 6500, city: 'mumbai', commissionPct: 10 },
  { hotelId: 'a7', name: 'Marine Stay', price: 4800, city: 'mumbai', commissionPct: 9 },
  { hotelId: 'a8', name: 'Gateway Hotel', price: 8800, city: 'mumbai', commissionPct: 14 },
];

export const supplierBHotels: Hotel[] = [
  // delhi
  { hotelId: 'b1', name: 'Holtin', price: 5340, city: 'delhi', commissionPct: 13 },
  { hotelId: 'b2', name: 'Radison', price: 5800, city: 'delhi', commissionPct: 10 },
  { hotelId: 'b3', name: 'Taj Palace', price: 9900, city: 'delhi', commissionPct: 12 },
  { hotelId: 'b4', name: 'Connaught Suites', price: 6100, city: 'delhi', commissionPct: 9 },
  { hotelId: 'b5', name: 'Lotus Residency', price: 4200, city: 'delhi', commissionPct: 10 },
  // mumbai
  { hotelId: 'b6', name: 'Sea View', price: 6200, city: 'mumbai', commissionPct: 12 },
  { hotelId: 'b7', name: 'Gateway Hotel', price: 9100, city: 'mumbai', commissionPct: 11 },
  { hotelId: 'b8', name: 'Juhu Beach Resort', price: 7400, city: 'mumbai', commissionPct: 13 },
];
