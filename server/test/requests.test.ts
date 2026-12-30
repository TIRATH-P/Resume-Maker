import { Document, Packer, Paragraph } from 'docx';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Match } from '@resume/shared';
import { createApp } from '../src/app.ts';
import { AiRunModel, DeveloperModel, ProjectModel, RequestModel, UserModel } from '../src/models.ts';
import { addTirath, signIn, startDb } from './helpers.ts';

const ask = vi.fn();
const config = { jwtSecret: 'x'.repeat(40), secureCookies: false, loginLimit: 1000 };
const app = createApp({ ...config, ask });
const jdText = 'We need RAG over documents and MCP servers. Kubernetes is a plus.';
const requirement = (id: string, term: string, priority = 'must') => ({ id, text: term, priority, anyOf: [term], quote: '' });
const body = { client: 'Sample Co', dueDate: '2027-01-08', role: 'Engineer', minYears: 5, jdText, requirements: [requirement('a', 'RAG'), requirement('b', 'MCP'), requirement('c', 'Kubernetes', 'nice')] };

let stop: () => Promise<void>;
beforeAll(async () => { stop = await startDb(); });
afterAll(() => stop?.());
beforeEach(async () => {
  ask.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await Promise.all([UserModel.deleteMany(), DeveloperModel.deleteMany(), ProjectModel.deleteMany(), RequestModel.deleteMany(), AiRunModel.deleteMany()]);
});

describe('reading a job description', () => {
  it('returns the tidied list and records the run', async () => {
    ask.mockResolvedValue({ result: { role: 'Engineer', minYears: 5, requirements: [{ text: 'RAG', priority: 'must', anyOf: ['RAG'], quote: 'RAG over documents' }] }, run: { model: 'm', inputTokens: 10, outputTokens: 5 } });
    const res = await (await signIn(app, 'bde')).post('/api/requests/extract').send({ jdText }).expect(200);
    expect(res.body.requirements).toEqual([{ id: 'r1', text: 'RAG', priority: 'must', anyOf: ['RAG'], quote: 'RAG over documents' }]);
    expect(await AiRunModel.findOne().lean()).toMatchObject({ aiModel: 'm', inputTokens: 10, ok: true });
  });
  it('explains each kind of failure without leaking details', async () => {
    const bde = await signIn(app, 'bde');
    for (const [error, status, message] of [
      [Object.assign(new Error('API key not valid: secret'), { status: 400 }), 503, /did not accept the key/],
      [Object.assign(new Error('quota'), { status: 429 }), 503, /limit/],
      [new SyntaxError('bad json'), 502, /Try again/],
    ] as const) {
      ask.mockRejectedValueOnce(error);
      const res = await bde.post('/api/requests/extract').send({ jdText }).expect(status);
      expect(res.body.error).toMatch(message);
      expect(res.body.error).not.toMatch(/secret/);
    }
    expect(await AiRunModel.countDocuments({ ok: false })).toBe(3);
  });
  it('works by hand when no key is set, and is closed to developers', async () => {
    const noAi = createApp(config);
    const bde = await signIn(noAi, 'bde');
    expect((await bde.post('/api/requests/extract').send({ jdText }).expect(503)).body.error).toMatch(/not set up/);
    await bde.post('/api/requests').send(body).expect(201);
    const dev = await signIn(app, 'developer', 'a'.repeat(24));
    await dev.post('/api/requests/extract').send({ jdText }).expect(403);
    await dev.get('/api/requests').expect(403);
    expect(ask).not.toHaveBeenCalled();
  });
  it('reads DOCX files and refuses other types', async () => {
    const bde = await signIn(app, 'bde');
    const send = (data: Buffer) => bde.post('/api/requests/read-file').set('Content-Type', 'application/octet-stream').send(data);
    const docx = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph('Need PostgreSQL')] }] }));
    expect((await send(docx).expect(200)).body.text).toBe('Need PostgreSQL');
    await send(Buffer.from('hello there')).expect(400);
    await send(Buffer.from('%PDF-1.7 broken')).expect(400);
    await send(Buffer.from('PK broken')).expect(400);
  });
});

describe('requests and matches', () => {
  it('saves, edits and refuses stale edits', async () => {
    const bde = await signIn(app, 'bde');
    const made = (await bde.post('/api/requests').send(body).expect(201)).body;
    await bde.put(`/api/requests/${made.id}`).send({ ...body, client: 'New', revision: 0 }).expect(200);
    await bde.put(`/api/requests/${made.id}`).send({ ...body, client: 'Old', revision: 0 }).expect(409);
    expect((await bde.get('/api/requests')).body).toMatchObject([{ client: 'New', requirementCount: 3 }]);
    await bde.post('/api/requests').send({ ...body, requirements: [] }).expect(400);
  });
  it('ranks by confirmed must-haves', async () => {
    const bde = await signIn(app, 'bde');
    await DeveloperModel.create({ name: 'Aaron', title: 'Dev' });
    await addTirath();
    const made = (await bde.post('/api/requests').send(body).expect(201)).body;
    const matches: Match[] = (await bde.get(`/api/requests/${made.id}/matches`).expect(200)).body;
    expect(matches.map((m) => [m.developer.name, m.mustCovered, m.mustTotal])).toEqual([['Tirath', 1, 2], ['Aaron', 0, 2]]);
    expect(matches[0]!.evidence.map((e) => e.level)).toEqual(['confirmed', 'listed', 'none']);
  });
});
