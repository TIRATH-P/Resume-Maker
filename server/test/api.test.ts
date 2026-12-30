import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Role } from '@resume/shared';
import { createApp } from '../src/app.ts';
import { hashPassword } from '../src/auth.ts';
import { DeveloperModel, ProjectModel, UserModel } from '../src/models.ts';
import { tirath, tirathProjects } from '../src/seedData.ts';

const config = { jwtSecret: 'x'.repeat(40), secureCookies: false, loginLimit: 1000 };
const password = 'correct horse battery';
const project = tirathProjects[2]!;
let db: MongoMemoryServer;
let hash: string;
const app = createApp(config);

beforeAll(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
  await UserModel.init();
  hash = await hashPassword(password);
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
beforeEach(async () => {
  await Promise.all([UserModel.deleteMany(), DeveloperModel.deleteMany(), ProjectModel.deleteMany()]);
});

async function signIn(role: Role, developerId: string | null = null) {
  const email = `${role}-${developerId ?? 'none'}@example.com`;
  await UserModel.create({ name: role, email, role, developerId, passwordHash: hash });
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password }).expect(200);
  return agent;
}
async function makeProject() {
  const bde = await signIn('bde');
  const dev = (await bde.post('/api/developers').send(tirath).expect(201)).body;
  const made = (await bde.post(`/api/developers/${dev.id}/projects`).send(project).expect(201)).body;
  return { bde, dev, made };
}

describe('sign-in', () => {
  it('rejects bad passwords and unknown emails with the same message', async () => {
    await signIn('admin');
    const a = await request(app).post('/api/auth/login').send({ email: 'admin-none@example.com', password: 'nope' }).expect(401);
    const b = await request(app).post('/api/auth/login').send({ email: 'who@example.com', password: 'nope' }).expect(401);
    expect(a.body).toEqual(b.body);
  });
  it('never returns the password hash, and sets an httpOnly cookie', async () => {
    await signIn('admin');
    const res = await request(app).post('/api/auth/login').send({ email: 'admin-none@example.com', password }).expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/hash/i);
    expect(res.headers['set-cookie']?.[0]).toMatch(/HttpOnly.*SameSite=Strict/);
  });
  it('blocks repeated failures', async () => {
    const strict = createApp({ ...config, loginLimit: 2 });
    const attempt = () => request(strict).post('/api/auth/login').send({ email: 'a@example.com', password: 'x' });
    await attempt().expect(401);
    await attempt().expect(401);
    await attempt().expect(429);
  });
  it('ends access as soon as the account is removed', async () => {
    const agent = await signIn('bde');
    await agent.get('/api/developers').expect(200);
    await UserModel.deleteMany();
    await agent.get('/api/developers').expect(401);
  });
  it('requires sign-in and hides accounts from non-admins', async () => {
    await request(app).get('/api/developers').expect(401);
    await (await signIn('bde')).get('/api/users').expect(403);
  });
});

describe('accounts', () => {
  it('links developer accounts to a real profile and refuses duplicates', async () => {
    const admin = await signIn('admin');
    const dev = (await admin.post('/api/developers').send(tirath).expect(201)).body;
    const user = { name: 'T', email: 'T@Example.com', password: 'a long password', role: 'developer' };
    await admin.post('/api/users').send(user).expect(400);
    await admin.post('/api/users').send({ ...user, developerId: 'f'.repeat(24) }).expect(400);
    await admin.post('/api/users').send({ ...user, developerId: dev.id }).expect(201);
    await admin.post('/api/users').send({ ...user, developerId: dev.id }).expect(409);
  });
});

describe('confirming projects', () => {
  it('lets only the developer who owns the project confirm it', async () => {
    const { bde, dev, made } = await makeProject();
    const admin = await signIn('admin');
    const other = await signIn('developer', 'a'.repeat(24));
    const owner = await signIn('developer', dev.id);
    const url = `/api/projects/${made.id}/confirm`;
    expect(made.status).toBe('draft');
    await bde.post(url).send({ revision: 0 }).expect(403);
    await admin.post(url).send({ revision: 0 }).expect(403);
    await other.post(url).send({ revision: 0 }).expect(404);
    const done = await owner.post(url).send({ revision: 0 }).expect(200);
    expect(done.body.status).toBe('confirmed');
    expect(done.body.confirmedAt).toBeTruthy();
  });
  it('refuses to confirm text that changed after the developer opened it', async () => {
    const { bde, dev, made } = await makeProject();
    const owner = await signIn('developer', dev.id);
    await bde.put(`/api/projects/${made.id}`).send({ ...project, description: 'Changed', revision: 0 }).expect(200);
    await owner.post(`/api/projects/${made.id}/confirm`).send({ revision: 0 }).expect(409);
  });
  it('removes the confirmation after any edit', async () => {
    const { bde, dev, made } = await makeProject();
    const owner = await signIn('developer', dev.id);
    await owner.post(`/api/projects/${made.id}/confirm`).send({ revision: 0 }).expect(200);
    const edited = await bde.put(`/api/projects/${made.id}`).send({ ...project, role: 'Architect', revision: 1 }).expect(200);
    expect(edited.body).toMatchObject({ status: 'needs_check', confirmedAt: null, role: 'Architect' });
  });
  it('ignores a status sent by the browser', async () => {
    const { bde, dev, made } = await makeProject();
    const created = await bde.post(`/api/developers/${dev.id}/projects`).send({ ...project, status: 'confirmed' }).expect(201);
    expect(created.body.status).toBe('draft');
    const edited = await bde.put(`/api/projects/${made.id}`).send({ ...project, status: 'confirmed', revision: 0 }).expect(200);
    expect(edited.body.status).toBe('draft');
  });
});

describe('library', () => {
  it('shows developers only their own profile', async () => {
    const { dev } = await makeProject();
    const owner = await signIn('developer', dev.id);
    const other = await signIn('developer', 'a'.repeat(24));
    await owner.get(`/api/developers/${dev.id}`).expect(200);
    await owner.get('/api/developers').expect(403);
    await other.get(`/api/developers/${dev.id}`).expect(404);
    await other.put(`/api/developers/${dev.id}`).send({ ...tirath, revision: 0 }).expect(404);
    await other.post(`/api/developers/${dev.id}/projects`).send(project).expect(404);
  });
  it('searches names, skills and project technologies, treating input as plain text', async () => {
    const { bde } = await makeProject();
    for (const q of ['tira', 'postgres', 'mobx']) expect((await bde.get('/api/developers').query({ q })).body).toHaveLength(1);
    for (const q of ['.*', 'kubernetes']) expect((await bde.get('/api/developers').query({ q })).body).toHaveLength(0);
    expect((await bde.get('/api/developers')).body[0]).toMatchObject({ projectCount: 1, confirmedCount: 0 });
  });
  it('refuses to overwrite a newer profile', async () => {
    const { bde, dev } = await makeProject();
    await bde.put(`/api/developers/${dev.id}`).send({ ...tirath, title: 'Lead', revision: 0 }).expect(200);
    await bde.put(`/api/developers/${dev.id}`).send({ ...tirath, title: 'Old', revision: 0 }).expect(409);
  });
  it('explains invalid input', async () => {
    const { bde, dev } = await makeProject();
    const res = await bde.post(`/api/developers/${dev.id}/projects`).send({ ...project, technologies: [] }).expect(400);
    expect(res.body.error).toMatch(/at least one technology/);
    await bde.get('/api/developers/nope').expect(404);
  });
});
