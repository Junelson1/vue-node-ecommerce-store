import type { NextFunction, Request, Response } from 'express';

export interface ApiError extends Error {
  status?: number;
}

export function errorHandler(err: ApiError, _req: Request, res: Response, _next: NextFunction): void {
  const status = err.status ?? 500;
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(status).json({ error: err.message || 'Internal server error' });
}

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Not found' });
}
