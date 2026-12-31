import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Response } from 'superagent';
import { createApp } from '../src/app.ts';
import { DeveloperModel, ExportModel, ProjectModel, RequestModel, ResumeModel, UserModel } from '../src/models.ts';
import { resumeHtml } from '../src/resumeHtml.ts';
import { tirath, tirathProjects } from '../src/seedData.ts';
import { addTirath, signIn, startDb } from './helpers.ts';

const app = createApp({ jwtSecret: 'x'.repeat(40), secureCookies: false, loginLimit: 1000 });
let stop: () => Promise<void>;
beforeAll(async () => { stop = await startDb(); });
afterAll(() => stop?.());
beforeEach(async () => {
  await Promise.all([UserModel.deleteMany(), DeveloperModel.deleteMany(), ProjectModel.deleteMany(), RequestModel.deleteMany(), ResumeModel.deleteMany(), ExportModel.deleteMany()]);
});
const binary = (res: Response, done: (err: Error | null, body: Buffer) => void) => {
  const parts: Buffer[] = [];
  res.on('data', (c: Buffer) => parts.push(c));
  res.on('end', () => done(null, Buffer.concat(parts)));
};

describe('building a resume', () => {
  it('starts with confirmed projects only, best match first', async () => {
    const bde = await signIn(app, 'bde');
    const dev = await addTirath(['RareForm']);
    const request = await bde.post('/api/requests').send({ client: 'C', dueDate: '', role: '', minYears: null, jdText: 'We need AWS experience here', requirements: [{ id: 'a', text: 'AWS', priority: 'must', anyOf: ['AWS'], quote: '' }] }).expect(201);
    const made = await bde.post('/api/resumes').send({ developerId: dev.id, requestId: request.body.id }).expect(201);
    expect(made.body.projectIds).toHaveLength(7);
    expect(made.body.projectIds[0]).toBe(dev.project('TenFunds'));
    expect(made.body.projectIds).not.toContain(dev.project('RareForm'));
  });
  it('refuses unconfirmed projects, other people\'s projects and invented synopsis points', async () => {
    const bde = await signIn(app, 'bde');
    const dev = await addTirath(['RareForm']);
    const other = await addTirath();
    const { id } = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId: null })).body;
    const put = (part: object) => bde.put(`/api/resumes/${id}`).send({ title: 'T', synopsis: [], projectIds: [], revision: 0, ...part });
    await put({ projectIds: [dev.project('RareForm')] }).expect(400);
    await put({ projectIds: [other.project('TenFunds')] }).expect(400);
    await put({ synopsis: ['Ten years of Kubernetes'] }).expect(400);
    await put({ projectIds: [dev.project('TenFunds')] }).expect(200);
    await put({}).expect(409);
  });
  it('will not export a project whose confirmation was lost', async () => {
    const bde = await signIn(app, 'bde');
    const dev = await addTirath();
    const resume = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId: null })).body;
    await bde.put(`/api/projects/${dev.project('UrbanCart')}`).send({ ...tirathProjects[4], role: 'CTO', revision: 0 }).expect(200);
    const res = await bde.post(`/api/resumes/${resume.id}/export`).send({ format: 'docx', revision: 0 }).expect(409);
    expect(res.body.error).toMatch(/UrbanCart/);
    expect((await bde.get(`/api/resumes/${resume.id}/preview`)).body.html).not.toMatch(/UrbanCart/);
    expect(await ExportModel.countDocuments()).toBe(0);
  });
  it('marks a request once a file has been made for it', async () => {
    const bde = await signIn(app, 'bde');
    const dev = await addTirath();
    const body = { client: 'Sample', dueDate: '', role: '', minYears: null, jdText: 'A made-up job description', requirements: [{ id: 'a', text: 'AWS', priority: 'must', anyOf: ['AWS'], quote: '' }] };
    const requestId = (await bde.post('/api/requests').send(body).expect(201)).body.id;
    const made = async () => (await bde.get('/api/requests')).body[0].resumeMade;
    const resume = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId })).body;
    expect(await made()).toBe(false);
    await bde.post(`/api/resumes/${resume.id}/export`).send({ format: 'docx', revision: 0 }).expect(201);
    expect(await made()).toBe(true);
  });
  it('is closed to developers', async () => {
    const dev = await addTirath();
    await (await signIn(app, 'developer', dev.id)).post('/api/resumes').send({ developerId: dev.id, requestId: null }).expect(403);
  });
});

describe('files', () => {
  it.each(['docx', 'pdf'] as const)('puts the whole resume in the %s and keeps that exact file', async (format) => {
    const bde = await signIn(app, 'bde');
    const dev = await addTirath();
    const resume = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId: null })).body;
    const made = (await bde.post(`/api/resumes/${resume.id}/export`).send({ format, revision: 0 }).expect(201)).body;
    expect(made.fileName).toBe(`Tirath - Sr Fullstack AI_ML Developer - MT.${format}`);
    const get = async () => (await bde.get(`/api/exports/${made.id}/file`).buffer(true).parse(binary as never).expect(200)).body as Buffer;
    const file = await get();
    const raw = format === 'pdf'
      ? (await extractText(await getDocumentProxy(new Uint8Array(file)), { mergePages: true })).text
      : (await mammoth.extractRawText({ buffer: file })).value;
    const flat = (s: string) => s.replace(/\s+/g, '');
    const text = flat(raw);
    for (const part of [tirath.synopsis[15]!, tirath.certifications[8]!.name, tirath.skills[7]!.items.join(', '), tirath.aiTools[2]!.usage, ...tirathProjects.flatMap((p) => [p.name, p.technologies.join(', ')])]) expect(text).toContain(flat(part));
    await DeveloperModel.updateOne({ _id: dev.id }, { name: 'Changed' });
    expect((await get()).equals(file)).toBe(true);
  });
  it('escapes library text and labels demo projects', () => {
    const html = resumeHtml({ ...tirath, name: '<img src=x>', projects: [{ ...tirathProjects[0]!, name: 'Bot', kind: 'demo' }], proposals: [], samples: [] }, true);
    expect(html).not.toContain('<img');
    expect(html).toContain('Bot (Demo project)');
  });
});
