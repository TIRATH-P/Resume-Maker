import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeProfile, projectInput } from '@resume/shared';
import { cleanProfile } from '../src/aiTasks.ts';
import type { ProfileReply } from '../src/aiTasks.ts';
import { createApp } from '../src/app.ts';
import { AiRunModel, DeveloperModel, DocumentModel, ExportModel, ProjectModel, RequestModel, ResumeModel, UserModel } from '../src/models.ts';
import { SAMPLE_NOTE, resumeHtml } from '../src/resumeHtml.ts';
import { tirath } from '../src/seedData.ts';
import { addTirath, signIn, startDb } from './helpers.ts';

const ask = vi.fn();
const app = createApp({ jwtSecret: 'x'.repeat(40), secureCookies: false, loginLimit: 1000, ask });
const answers = (result: unknown) => ask.mockResolvedValueOnce({ result, run: { model: 'm', inputTokens: 1, outputTokens: 1 } });

let stop: () => Promise<void>;
beforeAll(async () => { stop = await startDb(); });
afterAll(() => stop?.());
beforeEach(async () => {
  ask.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await Promise.all([UserModel, DeveloperModel, ProjectModel, RequestModel, ResumeModel, ExportModel, DocumentModel, AiRunModel].map((m) => (m as typeof UserModel).deleteMany()));
});

const text = `Asha Example, Backend Developer, 4 Years. Builds APIs with Go.
Skills: Go, PostgreSQL. Project: Stock Keeper. Role: Developer. Tracks warehouse stock. Wrote the stock API. Uses Go, PostgreSQL.`;
const reply: ProfileReply = {
  people: 1, name: 'Asha Example', title: 'Backend Developer', experience: '4 Years', education: 'PhD', synopsis: ['Builds APIs with Go.', 'Led a team using Kubernetes.'],
  skills: [{ group: 'Backend', items: ['Go', 'PostgreSQL', 'Rust'] }], certifications: [{ name: 'AWS Expert', url: 'https://example.com' }], aiTools: [],
  projects: [
    { name: 'Stock Keeper', role: 'Developer', description: 'Tracks warehouse stock.', responsibilities: ['Wrote the stock API.', 'Managed 12 people.'], technologies: ['Go', 'PostgreSQL', 'Redis'], kind: 'client' },
    { name: 'Ghost', role: 'Developer', description: 'Tracks warehouse stock.', responsibilities: [], technologies: ['Go'], kind: 'client' },
  ],
};

describe('reading a developer document', () => {
  it('keeps only what the document says', () => {
    const { profile, projects, dropped } = cleanProfile(reply, text, []);
    expect(profile).toMatchObject({ education: '', synopsis: ['Builds APIs with Go.'], skills: [{ group: 'Backend', items: ['Go', 'PostgreSQL'] }], certifications: [] });
    expect(projects).toEqual([{ ...reply.projects[0], responsibilities: ['Wrote the stock API.'], technologies: ['Go', 'PostgreSQL'] }]);
    expect(dropped).toEqual(expect.arrayContaining(['PhD', 'Rust', 'AWS Expert', 'Redis', 'Ghost']));
  });
  it('adds to a profile without changing what is there', () => {
    const { profile } = cleanProfile(reply, text, []);
    const merged = mergeProfile(tirath, { ...profile, skills: [{ group: 'New', items: ['ReactJS', 'Go', 'go'] }], synopsis: [tirath.synopsis[0]!.toUpperCase(), 'New line'] });
    expect(merged).toMatchObject({ name: 'Tirath', title: tirath.title, experience: tirath.experience });
    expect(merged.skills).toEqual([...tirath.skills, { group: 'New', items: ['Go'] }]);
    expect(merged.synopsis).toEqual([...tirath.synopsis, 'New line']);
  });
  it('accepts projects without a description or role, and wrapped lines', () => {
    const doc = 'Ravi Example\nSr. Frontend Developer\n01 Shop Desk\nRetail · 2 Months\n● Built mobile-\nfirst pages for shop\nowners.\nTech stack · AWS (EC2, S3), MongoDB.';
    const { projects, profile } = cleanProfile({ ...reply, name: 'Ravi Example', title: 'Sr. Frontend Developer', synopsis: [], certifications: [], skills: [{ group: 'All', items: ['AWS (EC2, S3)', 'Go'] }],
      projects: [{ name: 'Shop Desk', role: '', description: '', responsibilities: ['Built mobile-first pages for shop owners.'], technologies: ['AWS (EC2, S3)', 'MongoDB'], kind: 'client' }] }, doc, []);
    expect(projects).toMatchObject([{ role: 'Sr. Frontend Developer', description: '', responsibilities: ['Built mobile-first pages for shop owners.'] }]);
    // "Go" is only part of "MongoDB" here.
    expect(profile.skills).toEqual([{ group: 'All', items: ['AWS (EC2, S3)'] }]);
    expect(projectInput.safeParse(projects[0]).success).toBe(true);
    expect(projectInput.safeParse({ ...projects[0], responsibilities: [] }).success).toBe(false);
    expect(resumeHtml({ ...tirath, projects, proposals: [], samples: [] }, true)).not.toContain('Description:');
  });
  it.each(['admin', 'bde'] as const)('saves nothing until the %s does, and projects still need the developer', async (role) => {
    const admin = await signIn(app, role);
    answers(reply);
    const { profile, projects } = (await admin.post('/api/library/read').send({ text }).expect(200)).body;
    expect(await DeveloperModel.countDocuments()).toBe(0);
    const dev = (await admin.post('/api/library/import').send({ fileName: 'asha.pdf', text, profile, projects }).expect(201)).body;
    expect(await ProjectModel.find().lean()).toMatchObject([{ name: 'Stock Keeper', status: 'needs_check' }]);
    expect((await admin.get(`/api/developers/${dev.id}/documents`).expect(200)).body).toMatchObject([{ fileName: 'asha.pdf', text }]);
    const more = { fileName: 'b.pdf', text, profile, projects: [], revision: 0 };
    await admin.post(`/api/developers/${dev.id}/import`).send(more).expect(200);
    await admin.post(`/api/developers/${dev.id}/import`).send(more).expect(409);
    expect(await DocumentModel.countDocuments()).toBe(2);
    answers({ ...reply, people: 2 });
    expect((await admin.post('/api/library/read').send({ text }).expect(400)).body.error).toMatch(/one document for each/);
  });
});

describe('availability', () => {
  it('is set by an admin, shown to the BDE, and leaves the revision alone', async () => {
    const dev = await addTirath();
    const [admin, bde, developer] = [await signIn(app, 'admin'), await signIn(app, 'bde'), await signIn(app, 'developer', dev.id)];
    expect((await bde.get('/api/developers')).body[0].availability).toBeNull();
    const url = `/api/developers/${dev.id}/availability`;
    expect((await admin.put(url).send({ availability: 'bench' }).expect(200)).body).toMatchObject({ availability: 'bench', revision: 0 });
    await admin.put(url).send({ availability: 'busy' }).expect(400);
    for (const other of [bde, developer]) {
      await other.put(url).send({ availability: 'on_project' }).expect(403);
    }
    await developer.post('/api/library/read').send({ text }).expect(403);
    await developer.post('/api/library/import').send({}).expect(403);
    await developer.post(`/api/developers/${dev.id}/import`).send({}).expect(403);
    await developer.get(`/api/developers/${dev.id}/documents`).expect(403);
    // A normal profile edit does not reset it.
    await developer.put(`/api/developers/${dev.id}`).send({ ...tirath, revision: 0 }).expect(200);
    expect((await bde.get('/api/developers')).body[0].availability).toBe('bench');
  });
});

describe('sample projects', () => {
  const sample = (name: string, more = {}) => ({ name, description: 'The assistant would answer questions.', features: ['Search would run over documents.', 'We have built this before.'], technologies: ['Go', 'Go'], covers: ['MCP', 'Cooking'], ...more });
  async function start() {
    const dev = await addTirath();
    await DeveloperModel.updateOne({ _id: dev.id }, { availability: 'bench' });
    const bde = await signIn(app, 'bde');
    const request = (await bde.post('/api/requests').send({ client: 'C', dueDate: '', role: '', minYears: null, jdText: 'We need MCP experience please', requirements: [{ id: 'a', text: 'MCP', priority: 'must', anyOf: ['MCP'], quote: '' }] }).expect(201)).body;
    const resume = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId: request.id }).expect(201)).body;
    return { bde, dev, request, resume, at: `/api/resumes/${resume.id}` };
  }
  it('are written once per resume, labelled, and never counted as projects', async () => {
    const { bde, dev, request, resume, at } = await start();
    expect(resume.samples).toBeNull();
    answers({ samples: [sample('One <b>'), sample('Two'), sample('Three', { description: 'It was used by many clients.' })] });
    const made = (await bde.post(`${at}/samples`).send({ revision: 0 }).expect(200)).body;
    expect(made.samples).toMatchObject([{ name: 'One <b>', features: ['Search would run over documents.'], technologies: ['Go'], covers: ['MCP'], onResume: true }, { name: 'Two' }]);
    expect(JSON.stringify(ask.mock.calls[0]![0].input)).not.toContain('Tirath');
    await bde.post(`${at}/samples`).send({ revision: 0 }).expect(409);

    const { html } = (await bde.get(`${at}/preview`)).body;
    expect(html).toContain(SAMPLE_NOTE);
    expect(html).toContain('One &#60;b&#62;');
    expect(html.indexOf('One &#60;b')).toBeGreaterThan(html.indexOf(SAMPLE_NOTE));
    expect(await ProjectModel.countDocuments({ name: /One|Two/ })).toBe(0);
    expect((await bde.get(`/api/requests/${request.id}/matches`)).body[0]).toMatchObject({ mustCovered: 0, developer: { availability: 'bench' } });

    const file = (await bde.post(`${at}/export`).send({ format: 'docx', revision: made.revision }).expect(201)).body;
    const saved = (await ExportModel.findById(file.id).lean())!;
    expect(saved.snapshot).not.toHaveProperty('availability');
    const { value } = await (await import('mammoth')).default.extractRawText({ buffer: Buffer.from((saved.file as unknown as { buffer: Uint8Array }).buffer) });
    expect(value).toContain(SAMPLE_NOTE);

    const base = { title: 'T', synopsis: [], projectIds: [dev.project('TenFunds')], revision: made.revision };
    expect((await bde.put(at).send({ ...base, samples: [{ ...made.samples[0], description: 'We have built this.' }] }).expect(400)).body.error).toMatch(/past work/);
    await bde.put(at).send({ ...base, samples: made.samples.map((s: object) => ({ ...s, onResume: false })) }).expect(200);
    expect((await bde.get(`${at}/preview`)).body.html).not.toContain(SAMPLE_NOTE);
  });
  it('are refused when too few pass, and are not written for a resume without a client', async () => {
    const { bde, dev, at } = await start();
    answers({ samples: [sample('One'), sample('Two', { description: 'We have built it.' })] });
    await bde.post(`${at}/samples`).send({ revision: 0 }).expect(502);
    expect((await bde.get(at)).body.resume.samples).toBeNull();
    const plain = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId: null }).expect(201)).body;
    expect(plain.samples).toEqual([]);
    await bde.post(`/api/resumes/${plain.id}/samples`).send({ revision: 0 }).expect(400);
  });
});
