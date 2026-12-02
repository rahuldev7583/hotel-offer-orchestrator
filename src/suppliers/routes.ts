import { Router } from 'express';
import { supplierAHotels, supplierBHotels } from './data';

const router = Router();

router.get("/api/supplierA/hotels", (req, res) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.toLowerCase() : undefined;
    const filteredHotels = city ? supplierAHotels.filter((h) => h.city === city) : supplierAHotels;

    res.json(filteredHotels);

  } catch (error) {
    console.error("supplierA server error:", error);

    res.status(500).json({
      message: "Internal server error",
    });

  }
});

router.get("/api/supplierB/hotels", (req, res) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.toLowerCase() : undefined;
    const filteredHotels = city ? supplierBHotels.filter((h) => h.city === city) : supplierBHotels;

    res.json(filteredHotels);

  } catch (error) {
    console.error("supplierB server error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
});

export default router;
