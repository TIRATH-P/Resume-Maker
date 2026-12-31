import { Router } from 'express';
import { exportInput, findEvidence, newResumeInput, questionInput, rankProjects, requirementRef, resumeInput, revisionInput, wordingInUse } from '@resume/shared';
import type { Developer, ExportInfo, Project, Resume, ResumeContent, SampleProject, Tailored } from '@resume/shared';
import type { RunAi } from './ai.ts';
import { checkTailoring, cleanSamples, proposalTask, questionTask, samplesTask, tailorTask } from './aiTasks.ts';
import { currentUser } from './auth.ts';
import { claimsPastWork } from './claims.ts';
import { toDocx } from './docx.ts';
import { HttpError, objectId } from './http.ts';
import { ExportModel, ProjectModel, QuestionModel, ResumeModel } from './models.ts';
import { toPdf } from './pdf.ts';
import { STALE, findDeveloper, knownTerms, toDeveloper, toProject, toQuestion } from './records.ts';
import { findRequest, toRequest } from './requestRoutes.ts';
import { resumeHtml } from './resumeHtml.ts';

type ResumeDoc = NonNullable<Awaited<ReturnType<typeof findResume>>>;
const findResume = (id: string) => ResumeModel.findById(id).lean();
const toResume = (r: ResumeDoc): Resume => ({
  id: String(r._id), developerId: String(r.developerId), requestId: r.requestId ? String(r.requestId) : null,
  title: r.title, synopsis: r.synopsis, projectIds: r.projectIds.map(String), revision: r.revision,
  // Resumes made before stages 4 and 5 have none of these.
  gaps: (r.gaps ?? []).map((g) => (g.choice === 'propose' ? { requirement: g.requirement, choice: g.choice, text: g.text ?? '' } : { requirement: g.requirement, choice: 'leave_out' })),
  aiWording: { synopsis: r.aiWording?.synopsis ?? false, projectIds: r.aiWording?.projectIds ?? [] },
  samples: r.samples === null ? null : ((r.samples as SampleProject[] | undefined) ?? []),
  tailored: (r.tailored as Tailored | null | undefined) ?? null,
});
const toInfo = (e: { _id: unknown; fileName: string; createdAt: Date; createdByName: string }): ExportInfo => ({
  id: String(e._id), fileName: e.fileName, createdAt: e.createdAt.toISOString(), createdBy: e.createdByName,
});
const projectsOf = async (developerId: string) => (await ProjectModel.find({ developerId }).sort({ createdAt: 1, _id: 1 }).lean()).map(toProject);

/** Uses the current library text, and only confirmed projects and synopsis points that are still in the library. */
function buildContent(resume: Resume, developer: Developer, projects: Project[]) {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const usable: Project[] = [];
  const blocked: string[] = [];
  for (const id of resume.projectIds) {
    const p = byId.get(id);
    if (p?.status === 'confirmed') usable.push(p);
    else blocked.push(p?.name ?? 'A deleted project');
  }
  const { id: _id, revision: _revision, availability: _availability, ...profile } = developer;
  const wording = wordingInUse(resume, developer, projects);
  const content: ResumeContent = {
    ...profile, title: resume.title,
    synopsis: wording.synopsis,
    projects: usable.map(wording.project).map(({ name, role, description, responsibilities, technologies, kind }) => ({ name, role, description, responsibilities, technologies, kind })),
    proposals: resume.gaps.flatMap((g) => (g.choice === 'propose' ? [{ requirement: g.requirement, text: g.text }] : [])),
    samples: (resume.samples ?? []).filter((s) => s.onResume).map(({ name, description, features, technologies }) => ({ name, description, features, technologies })),
  };
  return { content, blocked };
}

export function resumeRoutes(runAi: RunAi): Router {
  const router = Router();

  const load = async (id: unknown) => {
    const found = await findResume(objectId(id));
    if (!found) throw new HttpError(404, 'Not found');
    const resume = toResume(found);
    const [developer, projects] = await Promise.all([findDeveloper(resume.developerId), projectsOf(resume.developerId)]);
    if (!developer) throw new HttpError(404, 'Not found');
    return { resume, developer: toDeveloper(developer), projects };
  };

  /** The client request behind a resume, which must contain the requirement when one is given. */
  const requestOf = async (resume: Resume, requirement?: string) => {
    const found = resume.requestId ? await findRequest(resume.requestId) : null;
    if (!found) throw new HttpError(400, 'This resume was not started from a client request');
    const request = toRequest(found);
    if (requirement !== undefined && !request.requirements.some((r) => r.text === requirement)) throw new HttpError(400, 'That requirement is not in the client request any more');
    return request;
  };

  router.post('/resumes', async (req, res) => {
    const input = newResumeInput.parse(req.body);
    const developer = await findDeveloper(input.developerId);
    if (!developer) throw new HttpError(404, 'Not found');
    const request = input.requestId ? await findRequest(input.requestId) : null;
    if (input.requestId && !request) throw new HttpError(404, 'Not found');
    const confirmed = (await projectsOf(input.developerId)).filter((p) => p.status === 'confirmed');
    const ordered = request ? rankProjects(confirmed, toRequest(request).requirements) : confirmed;
    const made = await ResumeModel.create({ ...input, title: developer.title, synopsis: developer.synopsis, projectIds: ordered.map((p) => p.id), samples: request ? null : [], createdBy: currentUser(res).id });
    res.status(201).json(toResume((await findResume(String(made._id)))!));
  });

  router.get('/resumes/:id', async (req, res) => {
    const { resume, developer, projects } = await load(req.params.id);
    const request = resume.requestId ? await findRequest(resume.requestId) : null;
    const exports = await ExportModel.find({ resumeId: resume.id }).sort({ createdAt: -1 }).select('fileName createdAt createdByName').lean();
    const questions = resume.requestId ? await QuestionModel.find({ developerId: resume.developerId, requestId: resume.requestId }).sort({ createdAt: 1 }).lean() : [];
    res.json({ resume, developer, projects, request: request && toRequest(request), questions: questions.map(toQuestion), exports: exports.map(toInfo) });
  });

  router.put('/resumes/:id', async (req, res) => {
    const { resume, developer, projects } = await load(req.params.id);
    const { revision } = revisionInput.parse(req.body);
    const input = resumeInput.parse(req.body);
    const confirmed = new Set(projects.filter((p) => p.status === 'confirmed').map((p) => p.id));
    if (input.projectIds.some((id) => !confirmed.has(id))) throw new HttpError(400, 'Only confirmed projects of this developer can go on the resume');
    if (input.synopsis.some((s) => !developer.synopsis.includes(s))) throw new HttpError(400, 'Synopsis points must come from the developer profile');
    if (input.samples?.some((s) => claimsPastWork([s.name, s.description, ...s.features].join('. ')))) throw new HttpError(400, 'A sample project must not mention past work or experience. Describe what it would do.');
    const before = new Map(resume.gaps.map((g) => [g.requirement, g.choice === 'propose' ? g.text : null]));
    for (const g of input.gaps ?? []) {
      if (g.choice !== 'propose' || before.get(g.requirement) === g.text) continue;
      if (claimsPastWork(g.text)) throw new HttpError(400, 'A proposal must not mention past work or experience. Describe what you would do.');
      // The developer is always asked first.
      const asked = resume.requestId && (await QuestionModel.exists({ developerId: resume.developerId, requestId: resume.requestId, requirement: g.requirement }));
      if (!asked) throw new HttpError(400, `Ask ${developer.name} about "${g.requirement}" before proposing an approach`);
    }
    const updated = await ResumeModel.findOneAndUpdate({ _id: resume.id, revision }, { $set: input, $inc: { revision: 1 } }, { returnDocument: 'after' }).lean();
    if (!updated) throw new HttpError(409, STALE);
    res.json(toResume(updated));
  });

  router.post('/resumes/:id/tailor', async (req, res) => {
    const { revision } = revisionInput.parse(req.body);
    const { resume, developer, projects } = await load(req.params.id);
    if (resume.revision !== revision) throw new HttpError(409, STALE);
    const { requirements } = await requestOf(resume);
    const chosen = resume.projectIds.flatMap((id) => projects.filter((p) => p.id === id && p.status === 'confirmed'));
    if (!chosen.length) throw new HttpError(400, 'Add at least one confirmed project first');
    const synopsis = resume.synopsis.filter((s) => developer.synopsis.includes(s));
    const raw = await runAi(tailorTask(requirements, synopsis, chosen), currentUser(res).id);
    const tailored = checkTailoring(raw, developer, synopsis, chosen, [...(await knownTerms()), ...requirements.flatMap((r) => [r.text, ...r.anyOf])]);
    const aiWording = { synopsis: tailored.synopsis !== null, projectIds: tailored.projects.map((p) => p.id) };
    const updated = await ResumeModel.findOneAndUpdate({ _id: resume.id, revision }, { $set: { tailored, aiWording }, $inc: { revision: 1 } }, { returnDocument: 'after' }).lean();
    if (!updated) throw new HttpError(409, STALE);
    res.json(toResume(updated));
  });

  router.post('/resumes/:id/samples', async (req, res) => {
    const { revision } = revisionInput.parse(req.body);
    const { resume, developer, projects } = await load(req.params.id);
    if (resume.revision !== revision) throw new HttpError(409, STALE);
    const { jdText, role, requirements } = await requestOf(resume);
    const notShown = requirements.filter((r) => findEvidence(r, developer, projects).level !== 'confirmed').map((r) => r.text);
    const raw = await runAi(samplesTask(jdText, role, requirements, notShown, developer.skills.flatMap((s) => s.items).slice(0, 80)), currentUser(res).id);
    const samples = cleanSamples(raw, requirements);
    if (samples.length < 2) throw new HttpError(502, 'AI wrote sample projects that read like past work, so they were not used. Try again.');
    const updated = await ResumeModel.findOneAndUpdate({ _id: resume.id, revision }, { $set: { samples }, $inc: { revision: 1 } }, { returnDocument: 'after' }).lean();
    if (!updated) throw new HttpError(409, STALE);
    res.json(toResume(updated));
  });

  router.post('/resumes/:id/draft-question', async (req, res) => {
    const { requirement } = requirementRef.parse(req.body);
    const { resume, developer, projects } = await load(req.params.id);
    const request = await requestOf(resume, requirement);
    const used = [...new Set([...projects.flatMap((p) => p.technologies), ...developer.skills.flatMap((s) => s.items)])].slice(0, 80);
    const draft = await runAi(questionTask(requirement, request.role, used), currentUser(res).id);
    res.json({ text: draft.question.trim().slice(0, 1000), idea: draft.idea.trim().slice(0, 1000) });
  });
  router.post('/resumes/:id/draft-proposal', async (req, res) => {
    const { requirement } = requirementRef.parse(req.body);
    const { resume } = await load(req.params.id);
    const request = await requestOf(resume, requirement);
    const others = request.requirements.map((r) => r.text).filter((t) => t !== requirement);
    res.json({ text: (await runAi(proposalTask(requirement, request.role, others), currentUser(res).id)).text.trim() });
  });
  router.post('/resumes/:id/questions', async (req, res) => {
    const input = questionInput.parse(req.body);
    const { resume } = await load(req.params.id);
    await requestOf(resume, input.requirement);
    const made = await QuestionModel.create({ ...input, developerId: resume.developerId, requestId: resume.requestId!, askedBy: currentUser(res).name });
    res.status(201).json(toQuestion(made));
  });

  router.get('/resumes/:id/preview', async (req, res) => {
    const { resume, developer, projects } = await load(req.params.id);
    res.json({ html: resumeHtml(buildContent(resume, developer, projects).content, true) });
  });

  router.post('/resumes/:id/export', async (req, res) => {
    const { format, revision } = exportInput.parse(req.body);
    const { resume, developer, projects } = await load(req.params.id);
    if (resume.revision !== revision) throw new HttpError(409, STALE);
    const { content, blocked } = buildContent(resume, developer, projects);
    if (blocked.length) throw new HttpError(409, `Not confirmed any more: ${blocked.join(', ')}. Ask the developer to confirm, or take it off the resume.`);
    if (!content.projects.length) throw new HttpError(400, 'Add at least one confirmed project first');
    const file = format === 'pdf' ? await toPdf(content) : await toDocx(content);
    const fileName = `${content.name} - ${content.title} - MT`.replace(/[^\p{L}\p{N} .,()+&-]+/gu, '_').slice(0, 120) + `.${format}`;
    const saved = await ExportModel.create({ resumeId: resume.id, format, fileName, snapshot: content, file, createdByName: currentUser(res).name });
    res.status(201).json(toInfo(saved));
  });

  router.get('/exports/:id/file', async (req, res) => {
    const found = await ExportModel.findById(objectId(req.params.id));
    if (!found) throw new HttpError(404, 'Not found');
    res.type(found.format).attachment(found.fileName).send(found.file);
  });
  return router;
}
