import express from 'express';
import { config } from './config';
import healthRouter from './health/routes';
import hotelRouter from './hotels/routes';
import supplierRouter from './suppliers/routes';

const app = express();

app.use(healthRouter);
app.use(supplierRouter);
app.use(hotelRouter);

app.listen(config.port, () => {
  console.log(`Server listening on port ${config.port}`);
});
