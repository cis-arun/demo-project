import { logger } from '../config/logger.js';

export function notFound(_req, res) {
  res.status(404).json({ error: { message: 'Route not found' } });
}

export function errorHandler(error, req, res, _next) {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600
    ? error.status
    : 500;
  if (status >= 500) logger.error({ err: error, method: req.method, path: req.path }, 'Request failed');
  res.status(status).json({
    error: {
      message: status === 500 ? 'Internal server error' : error.message,
      ...(error.details ? { details: error.details } : {}),
    },
  });
}
