import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Role, User } from '@resume/shared';
import { HttpError } from './http.ts';
import { UserModel } from './models.ts';

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
export const COOKIE = 'session';
export const SESSION_MS = 12 * 60 * 60 * 1000;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [salt = '', hash = ''] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = await derive(password, Buffer.from(salt, 'hex'), 64);
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}

export const signSession = (userId: string, secret: string) =>
  jwt.sign({}, secret, { subject: userId, expiresIn: SESSION_MS / 1000, algorithm: 'HS256' });

export function toUser(u: { _id: unknown; name: string; email: string; role: Role; developerId?: unknown }): User {
  return { id: String(u._id), name: u.name, email: u.email, role: u.role, developerId: u.developerId ? String(u.developerId) : null };
}

/** Loads the user on every request, so role changes and removals apply at once. */
export const requireUser = (secret: string) => async (req: Request, res: Response, next: NextFunction) => {
  let userId: string | undefined;
  try {
    userId = jwt.verify(String(req.cookies?.[COOKIE] ?? ''), secret, { algorithms: ['HS256'] }).sub as string;
  } catch {
    throw new HttpError(401, 'Please sign in');
  }
  const user = await UserModel.findById(userId).lean();
  if (!user) throw new HttpError(401, 'Please sign in');
  res.locals.user = toUser(user);
  next();
};

export const currentUser = (res: Response) => res.locals.user as User;

export const allow = (...roles: Role[]) => (_req: Request, res: Response, next: NextFunction) => {
  if (!roles.includes(currentUser(res).role)) throw new HttpError(403, 'You do not have access to this');
  next();
};
