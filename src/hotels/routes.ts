import { Router, Request, Response } from 'express';
import { temporalClient } from '../temporal/client';
import hotelOffersWorkflow from '../workflows';

const router = Router();

router.get('/api/hotels', async (req: Request, res: Response) => {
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

    try {
      const hotels = await temporalClient.workflow.execute(hotelOffersWorkflow, {
        taskQueue: 'hotel-offers',
        workflowId: `hotels-${city}-${Date.now()}`,
        workflowExecutionTimeout: '1 minute',
        args: [{ city, minPrice, maxPrice }],
      });
      res.json(hotels);
    } catch (error) {
      console.error('Workflow failed:', error);
      res.status(502).json({ error: 'Failed to fetch hotel offers from suppliers' });
    }

  } catch (error) {
    console.error('Server error:', error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
});

export default router;
