import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import type { Express } from 'express';
import type { Role } from '@resume/shared';
import { hashPassword } from '../src/auth.ts';
import { DeveloperModel, ProjectModel, UserModel } from '../src/models.ts';
import { tirath, tirathProjects } from '../src/seedData.ts';

const password = 'correct horse battery';
export async function startDb() {
  const db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  return async () => {
    await mongoose.disconnect();
    await db.stop();
  };
}
export async function signIn(app: Express, role: Role, developerId: string | null = null) {
  const email = `${role}-${developerId ?? 'none'}@example.com`;
  await UserModel.create({ name: role, email, role, developerId, passwordHash: await hashPassword(password) });
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}
/** Tirath with all projects confirmed, except those named. */
export async function addTirath(unconfirmed: string[] = []) {
  const dev = await DeveloperModel.create(tirath);
  const projects = await ProjectModel.insertMany(tirathProjects.map((p) => ({ ...p, developerId: dev._id, status: unconfirmed.includes(p.name) ? 'needs_check' : 'confirmed' })));
  return { id: String(dev._id), project: (name: string) => String(projects.find((p) => p.name === name)!._id) };
}
