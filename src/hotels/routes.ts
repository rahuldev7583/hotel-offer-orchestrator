import { Router, Request, Response } from 'express';

const router = Router();

router.get('/api/hotels', (req: Request, res: Response) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
    if (!city) {
      res.status(400).json({ error: 'city query param is required' });
      return;
    }

    const minPrice = req.query.minPrice !== undefined
      ? Number(req.query.minPrice)
      : undefined;

    const maxPrice = req.query.maxPrice !== undefined
      ? Number(req.query.maxPrice)
      : undefined;

    if (
      (minPrice !== undefined && (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
    ) {
      res.status(400).json({ error: "Invalid price range" });
      return;
    }

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      res.status(400).json({ error: 'minPrice must be less than or equal to maxPrice' });
      return;
    }

    //mock hotels
    const hotels = [
      { name: 'Holtin', price: 5000, supplier: 'Supplier A', commissionPct: 10 },
      { name: 'Radison', price: 5800, supplier: 'Supplier B', commissionPct: 10 },
      { name: 'Connaught Suites', price: 6100, supplier: 'Supplier B', commissionPct: 9 },
    ];

    res.json(hotels);

  } catch (error) {
    console.error("Server error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
});

export default router;
