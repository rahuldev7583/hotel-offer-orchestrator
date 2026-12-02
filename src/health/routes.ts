import { Router } from 'express';
import { config } from '../config';
import { redis } from '../redis/client';
import { temporalClient } from '../temporal/client';

const router = Router();
const TIMEOUT_MS = 2000;

type State = 'up' | 'down';

const check = async (name: string, fn: () => Promise<unknown>): Promise<State> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), TIMEOUT_MS);
  });
  try {
    await Promise.race([fn(), timeout]);
    return 'up';
  } catch (error) {
    console.error(`Health check failed: ${name}`, String(error));
    return 'down';
  } finally {
    clearTimeout(timer);
  }
}

const checkSupplier = async (path: string): Promise<void> => {
  const res = await fetch(`${config.supplierBaseUrl}${path}?city=delhi`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
}

router.get(['/health', '/api/health'], async (_req, res) => {
  const [a, b, redisState, temporal] = await Promise.all([
    check('supplierA', () => checkSupplier('/api/supplierA/hotels')),
    check('supplierB', () => checkSupplier('/api/supplierB/hotels')),
    check('redis', () => redis.ping()),
    check('temporal', () => temporalClient.connection.workflowService.getSystemInfo({})),
  ]);


  let status: 'ok' | 'degraded' | 'down' = 'ok';
  if (redisState === 'down' || temporal === 'down' || (a === 'down' && b === 'down')) {
    status = 'down';
  } else if (a === 'down' || b === 'down') {
    status = 'degraded';
  }

  res.status(status === 'down' ? 503 : 200).json({
    status,
    suppliers: { A: a, B: b },
    redis: redisState,
    temporal,
  });
});

export default router;
