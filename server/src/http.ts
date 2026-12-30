import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function objectId(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new HttpError(404, 'Not found');
  return value;
}

export function onError(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: err.message });
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const where = issue?.path.join('.');
    return void res.status(400).json({ error: `${issue?.message ?? 'Invalid input'}${where ? ` (${where})` : ''}` });
  }
  if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
    return void res.status(409).json({ error: err.keyPattern?.email ? 'That email already has an account' : 'This has already been added' });
  }
  const status = (err as { status?: number } | null)?.status;
  if (status && status >= 400 && status < 500) return void res.status(status).json({ error: 'The request could not be read' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
