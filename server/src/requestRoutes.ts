import express, { Router } from 'express';
import { jdInput, matchDeveloper, rankMatches, requestInput, revisionInput } from '@resume/shared';
import type { ClientRequest, Match, RequestSummary } from '@resume/shared';
import type { RunAi } from './ai.ts';
import { cleanExtraction, readJdTask } from './aiTasks.ts';
import { currentUser } from './auth.ts';
import { HttpError, objectId } from './http.ts';
import { readJdFile } from './jdFile.ts';
import { DeveloperModel, ExportModel, ProjectModel, RequestModel, ResumeModel } from './models.ts';
import { STALE, toDeveloper, toProject } from './records.ts';

type RequestDoc = NonNullable<Awaited<ReturnType<typeof findRequest>>>;
export const findRequest = (id: string) => RequestModel.findById(id).lean();
export const toRequest = (r: RequestDoc): ClientRequest => ({
  id: String(r._id), client: r.client, dueDate: r.dueDate, role: r.role, minYears: r.minYears ?? null, jdText: r.jdText,
  requirements: r.requirements.map((q) => ({ id: q.id, text: q.text, priority: q.priority, anyOf: q.anyOf, quote: q.quote })),
  revision: r.revision,
});

export function requestRoutes(runAi: RunAi): Router {
  const router = Router();

  router.post('/requests/read-file', express.raw({ type: () => true, limit: '10mb' }), async (req, res) => {
    if (!Buffer.isBuffer(req.body)) throw new HttpError(400, 'Upload a PDF or DOCX file');
    res.json({ text: await readJdFile(req.body) });
  });

  router.post('/requests/extract', async (req, res) => {
    const { jdText } = jdInput.parse(req.body);
    res.json(cleanExtraction(await runAi(readJdTask(jdText), currentUser(res).id), jdText));
  });

  router.get('/requests', async (_req, res) => {
    const rows = await RequestModel.find().sort({ createdAt: -1 }).select('client role dueDate requirements.id').lean();
    const made = new Set((await ResumeModel.distinct('requestId', { _id: { $in: await ExportModel.distinct('resumeId') } })).map(String));
    const out: RequestSummary[] = rows.map((r) => ({ id: String(r._id), client: r.client, role: r.role, dueDate: r.dueDate, requirementCount: r.requirements.length, resumeMade: made.has(String(r._id)) }));
    res.json(out);
  });
  router.post('/requests', async (req, res) => {
    const made = await RequestModel.create({ ...requestInput.parse(req.body), createdBy: currentUser(res).id });
    res.status(201).json(toRequest((await findRequest(String(made._id)))!));
  });
  router.get('/requests/:id', async (req, res) => {
    const found = await findRequest(objectId(req.params.id));
    if (!found) throw new HttpError(404, 'Not found');
    res.json(toRequest(found));
  });
  router.put('/requests/:id', async (req, res) => {
    const id = objectId(req.params.id);
    const { revision } = revisionInput.parse(req.body);
    const updated = await RequestModel.findOneAndUpdate({ _id: id, revision }, { $set: requestInput.parse(req.body), $inc: { revision: 1 } }, { returnDocument: 'after' }).lean();
    if (!updated) throw (await findRequest(id)) ? new HttpError(409, STALE) : new HttpError(404, 'Not found');
    res.json(toRequest(updated));
  });

  router.get('/requests/:id/matches', async (req, res) => {
    const request = await findRequest(objectId(req.params.id));
    if (!request) throw new HttpError(404, 'Not found');
    const [developers, projects] = await Promise.all([DeveloperModel.find().lean(), ProjectModel.find().lean()]);
    const byDeveloper = Map.groupBy(projects.map(toProject), (p) => p.developerId);
    const matches: Match[] = developers.map((d) => matchDeveloper(toDeveloper(d), byDeveloper.get(String(d._id)) ?? [], toRequest(request).requirements));
    res.json(rankMatches(matches));
  });
  return router;
}
