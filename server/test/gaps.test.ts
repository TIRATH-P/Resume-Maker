import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { AiRunModel, DeveloperModel, ExportModel, ProjectModel, QuestionModel, RequestModel, ResumeModel, UserModel } from '../src/models.ts';
import { PROPOSAL_NOTE } from '../src/resumeHtml.ts';
import { tirath, tirathProjects } from '../src/seedData.ts';
import { addTirath, signIn, startDb } from './helpers.ts';

const ask = vi.fn();
const app = createApp({ jwtSecret: 'x'.repeat(40), secureCookies: false, loginLimit: 1000, ask });
const answers = (result: unknown) => ask.mockResolvedValueOnce({ result, run: { model: 'm', inputTokens: 1, outputTokens: 1 } });
const requirement = (id: string, term: string) => ({ id, text: term, priority: 'must', anyOf: [term], quote: '' });

let stop: () => Promise<void>;
beforeAll(async () => { stop = await startDb(); await QuestionModel.init(); });
afterAll(() => stop?.());
beforeEach(async () => {
  ask.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await Promise.all([UserModel, DeveloperModel, ProjectModel, RequestModel, ResumeModel, ExportModel, QuestionModel, AiRunModel].map((m) => (m as typeof UserModel).deleteMany()));
});

async function start(names = ['TenFunds', 'UrbanCart']) {
  const bde = await signIn(app, 'bde');
  const dev = await addTirath();
  const developer = await signIn(app, 'developer', dev.id);
  const request = (await bde.post('/api/requests').send({ client: 'C', dueDate: '', role: 'Engineer', minYears: null, jdText: 'We need MCP and AWS experience', requirements: [requirement('a', 'AWS'), requirement('b', 'MCP')] }).expect(201)).body;
  const made = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId: request.id }).expect(201)).body;
  const at = `/api/resumes/${made.id}`;
  const base = { title: 'T', synopsis: tirath.synopsis, projectIds: names.map(dev.project) };
  const resume = (await bde.put(at).send({ ...base, revision: 0 }).expect(200)).body;
  const html = async () => (await bde.get(`${at}/preview`).expect(200)).body.html as string;
  const askDeveloper = async (idea = '') => (await bde.post(`${at}/questions`).send({ requirement: 'MCP', text: 'Have you used MCP?', idea }).expect(201)).body;
  return { bde, dev, developer, at, base, resume, html, askDeveloper };
}
const tenFunds = tirathProjects.find((p) => p.name === 'TenFunds')!;

describe('AI wording', () => {
  const reply = {
    synopsis: [1, 2, 3, 4].map((n) => ({ text: tirath.synopsis[n]!, sources: [`s${n + 1}`] })),
    projects: [
      { id: 'p1', description: `${tenFunds.description.split('. ')[0]}.`, responsibilities: [3, 1, 2, 99, 3] },
      { id: 'p2', description: 'An online shop running on Kubernetes.', responsibilities: [1] },
    ],
  };
  it('prints supported wording, keeps the original for the rest, and leaves the library alone', async () => {
    const { bde, at, resume, html, dev } = await start();
    answers({ ...reply, synopsis: [...reply.synopsis, { text: 'Works with HIPAA data.', sources: ['s1'] }, { text: 'Builds web apps.', sources: ['s99'] }] });
    const { body } = await bde.post(`${at}/tailor`).send({ revision: resume.revision }).expect(200);
    expect(body.tailored.projects).toMatchObject([{ id: dev.project('TenFunds'), keep: [2, 0, 1] }]);
    expect(body.tailored.rejected).toHaveLength(3);
    const page = await html();
    expect(page).not.toMatch(/Kubernetes|HIPAA|Builds web apps/);
    expect(page.indexOf(tenFunds.responsibilities[2]!.slice(0, 40))).toBeLessThan(page.indexOf(tenFunds.responsibilities[0]!.slice(0, 40)));
    expect((await ProjectModel.findById(dev.project('TenFunds')).lean())!.description).toBe(tenFunds.description);
    expect(JSON.stringify(ask.mock.calls[0]![0].input)).not.toContain('Tirath');
  });
  it('can be turned off, and is dropped when the project changes', async () => {
    const { bde, at, base, resume, html, dev, developer } = await start();
    answers({ ...reply, synopsis: [] });
    const made = (await bde.post(`${at}/tailor`).send({ revision: resume.revision }).expect(200)).body;
    const ending = tenFunds.responsibilities.at(-1)!.slice(0, 30);
    expect(await html()).not.toContain(ending);
    const off = (await bde.put(at).send({ ...base, aiWording: { synopsis: false, projectIds: [] }, revision: made.revision }).expect(200)).body;
    expect(await html()).toContain(ending);
    await bde.put(at).send({ ...base, aiWording: made.aiWording, revision: off.revision }).expect(200);
    expect(await html()).not.toContain(ending);
    const id = dev.project('TenFunds');
    await bde.put(`/api/projects/${id}`).send({ ...tenFunds, role: 'Tester', revision: 0 }).expect(200);
    await developer.post(`/api/projects/${id}/confirm`).send({ revision: 1 }).expect(200);
    expect(await html()).toContain(ending);
  });
  it('changes nothing when AI fails or the resume moved on', async () => {
    const { bde, at, resume } = await start();
    ask.mockRejectedValueOnce(new Error('slow'));
    expect((await bde.post(`${at}/tailor`).send({ revision: resume.revision }).expect(502)).body.error).toMatch(/original wording/);
    await bde.post(`${at}/tailor`).send({ revision: 0 }).expect(409);
    expect((await bde.get(at)).body.resume.tailored).toBeNull();
  });
});

describe('questions for the developer', () => {
  const did = { reply: 'did_it', name: 'Order bot', role: 'Engineer', kind: 'client', what: 'A server that lets support staff look up orders.', did: 'Wrote the MCP server\nAdded tests for each tool', technologies: ['MCP', 'Node.js'] };
  it('turns an answer into a draft that counts only after the developer confirms it', async () => {
    const { bde, developer, askDeveloper, at, dev } = await start();
    const q = await askDeveloper('You could build a shop.');
    await bde.post(`${at}/questions`).send({ requirement: 'MCP', text: 'Again?', idea: '' }).expect(409);
    answers({ description: 'A server that lets support staff look up orders.', responsibilities: ['Wrote the MCP server.', 'Added tests for each tool.'] });
    const { projectId } = (await developer.post(`/api/questions/${q.id}/answer`).send(did).expect(200)).body;
    expect(JSON.stringify(ask.mock.calls[0]![0].input)).not.toContain('shop');
    expect(await ProjectModel.findById(projectId).lean()).toMatchObject({ status: 'draft', kind: 'client', responsibilities: ['Wrote the MCP server.', 'Added tests for each tool.'] });
    const level = async () => (await bde.get(`/api/requests/${q.requestId}/matches`)).body[0].evidence[1].level;
    expect(await level()).toBe('unconfirmed');
    await bde.post(`/api/projects/${projectId}/confirm`).send({ revision: 0 }).expect(403);
    await developer.post(`/api/projects/${projectId}/confirm`).send({ revision: 0 }).expect(200);
    expect(await level()).toBe('confirmed');
    await developer.post(`/api/questions/${q.id}/answer`).send(did).expect(409);
    expect(await ProjectModel.countDocuments({ developerId: dev.id })).toBe(tirathProjects.length + 1);
  });
  it.each([['invents something', { description: 'Led a team of 12 using LangChain.', responsibilities: ['Wrote it.'] }], ['fails', null]])('uses the developer\'s own words when AI %s', async (_, result) => {
    const { developer, askDeveloper } = await start();
    const q = await askDeveloper();
    if (result) answers(result); else ask.mockRejectedValueOnce(new Error('slow'));
    const { projectId } = (await developer.post(`/api/questions/${q.id}/answer`).send(did).expect(200)).body;
    expect(await ProjectModel.findById(projectId).lean()).toMatchObject({ description: did.what, responsibilities: ['Wrote the MCP server', 'Added tests for each tool'] });
  });
  it('refuses the example idea as an answer, and labels suggested builds as demos', async () => {
    const { developer, askDeveloper } = await start();
    const idea = 'You could build an assistant that searches policy documents and calls tools through an MCP server.';
    const q = await askDeveloper(idea);
    const url = `/api/questions/${q.id}/answer`;
    expect((await developer.post(url).send({ ...did, what: idea }).expect(400)).body.error).toMatch(/own project/);
    await developer.post(url).send({ reply: 'will_build' }).expect(200);
    ask.mockRejectedValueOnce(new Error('slow'));
    const { projectId } = (await developer.post(url).send(did).expect(200)).body;
    expect((await ProjectModel.findById(projectId).lean())!.kind).toBe('demo');
  });
  it('can only be answered by the developer it was sent to', async () => {
    const { bde, askDeveloper, dev } = await start();
    const q = await askDeveloper();
    const other = await signIn(app, 'developer', 'b'.repeat(24));
    await other.post(`/api/questions/${q.id}/answer`).send({ reply: 'no' }).expect(404);
    await other.get(`/api/developers/${dev.id}/questions`).expect(404);
    await bde.post(`/api/questions/${q.id}/answer`).send({ reply: 'no' }).expect(403);
  });
});

describe('proposed approaches', () => {
  it('come after the question, never claim past work, and always carry the note', async () => {
    const { bde, developer, at, base, resume, askDeveloper, html } = await start();
    const put = (text: string) => bde.put(at).send({ ...base, gaps: [{ requirement: 'MCP', choice: 'propose', text }], revision: resume.revision });
    expect((await put('We would build a small server.').expect(400)).body.error).toMatch(/^Ask Tirath/);
    const q = await askDeveloper();
    await developer.post(`/api/questions/${q.id}/answer`).send({ reply: 'no' }).expect(200);
    await put('We have built many servers.').expect(400);
    expect(await html()).not.toContain(PROPOSAL_NOTE);
    const saved = (await put('We would build a small <server>.').expect(200)).body;
    expect(await html()).toContain(PROPOSAL_NOTE);
    expect(await html()).toContain('small &#60;server&#62;');
    const made = (await bde.post(`${at}/export`).send({ format: 'docx', revision: saved.revision }).expect(201)).body;
    const { snapshot, file } = (await ExportModel.findById(made.id).lean())!;
    expect(snapshot.proposals).toEqual([{ requirement: 'MCP', text: 'We would build a small <server>.' }]);
    const { value } = await (await import('mammoth')).default.extractRawText({ buffer: Buffer.from((file as unknown as { buffer: Uint8Array }).buffer) });
    expect(value).toContain(PROPOSAL_NOTE);
    await bde.put(at).send({ ...base, gaps: [{ requirement: 'MCP', choice: 'leave_out' }], revision: saved.revision }).expect(200);
    expect(await html()).not.toContain(PROPOSAL_NOTE);
  });
  it('need a client request, and drafts only cover its requirements', async () => {
    const { bde, at, dev } = await start();
    const plain = (await bde.post('/api/resumes').send({ developerId: dev.id, requestId: null }).expect(201)).body;
    await bde.post(`/api/resumes/${plain.id}/tailor`).send({ revision: 0 }).expect(400);
    await bde.post(`${at}/draft-question`).send({ requirement: 'COBOL' }).expect(400);
    expect(ask).not.toHaveBeenCalled();
  });
});
