import express from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { pool } from './config/database.js';
import { logger } from './config/logger.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import employeeRoutes from './routes/employee-routes.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(pinoHttp({ logger }));
app.use(express.json({ limit: '32kb' }));

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));
app.get('/ready', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ready', database: 'connected' });
  } catch (error) {
    logger.warn({ err: error }, 'Readiness check could not reach the database');
    res.status(503).json({ status: 'not_ready', database: 'unavailable' });
  }
});
app.use('/api/employees', employeeRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
