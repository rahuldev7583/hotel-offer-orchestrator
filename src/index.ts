import express from 'express';
import { config } from './config';
import supplierRouter from './suppliers/routes';

const app = express();

app.get('/api/health', (req, res) => {
  res.json({ message: "Server is running" });
});

app.use(supplierRouter);

app.listen(config.port, () => {
  console.log(`Server listening on port ${config.port}`);
});
