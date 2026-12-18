import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'employee_db',
  user: process.env.DB_USER || 'employee_app',
  password: process.env.DB_PASSWORD,
  max: Number(process.env.DB_POOL_MAX || 10),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: 'employee-management-api',
});

pool.on('error', (error) => {
  logger.error({ err: error }, 'Unexpected idle database client error');
});

import { logger } from './logger.js';
