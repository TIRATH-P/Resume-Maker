import { Router } from 'express';
import { availabilityInput, importInput, readProfileInput, revisionInput } from '@resume/shared';
import type { DeveloperDocument } from '@resume/shared';
import type { RunAi } from './ai.ts';
import { cleanProfile, readProfileTask } from './aiTasks.ts';
import { allow, currentUser } from './auth.ts';
import { HttpError, objectId } from './http.ts';
import { DeveloperModel, DocumentModel, ProjectModel } from './models.ts';
import { STALE, findDeveloper, knownTerms, toDeveloper } from './records.ts';

/** The knowledge base: developer documents and who is free. */
export function libraryRoutes(runAi: RunAi): Router {
  const router = Router();
  const admin = allow('admin');
  const staff = allow('admin', 'bde');

  router.put('/developers/:id/availability', admin, async (req, res) => {
    // The revision stays the same, because nothing that appears on a resume has changed.
    const updated = await DeveloperModel.findByIdAndUpdate(objectId(req.params.id), { $set: availabilityInput.parse(req.body) }, { returnDocument: 'after' }).lean();
    if (!updated) throw new HttpError(404, 'Not found');
    res.json(toDeveloper(updated));
  });

  /** Nothing is saved here. A person checks the result first. */
  router.post('/library/read', staff, async (req, res) => {
    const { text } = readProfileInput.parse(req.body);
    const raw = await runAi(readProfileTask(text), currentUser(res).id);
    if (raw.people > 1) throw new HttpError(400, 'This document describes more than one person. Upload one document for each developer.');
    res.json(cleanProfile(raw, text, await knownTerms()));
  });

  const addRest = async (developerId: string, { projects, fileName, text }: ReturnType<typeof importInput.parse>, uploadedBy: string) => {
    // Read from a document, so the developer still has to confirm each one.
    await ProjectModel.insertMany(projects.map((p) => ({ ...p, developerId, status: 'needs_check' })));
    await DocumentModel.create({ developerId, fileName, text, uploadedBy });
  };
  router.post('/library/import', staff, async (req, res) => {
    const input = importInput.parse(req.body);
    const id = String((await DeveloperModel.create(input.profile))._id);
    await addRest(id, input, currentUser(res).name);
    res.status(201).json(toDeveloper((await findDeveloper(id))!));
  });
  router.post('/developers/:id/import', staff, async (req, res) => {
    const id = objectId(req.params.id);
    const input = importInput.parse(req.body);
    const { revision } = revisionInput.parse(req.body);
    const updated = await DeveloperModel.findOneAndUpdate({ _id: id, revision }, { $set: input.profile, $inc: { revision: 1 } }, { returnDocument: 'after' }).lean();
    if (!updated) throw (await findDeveloper(id)) ? new HttpError(409, STALE) : new HttpError(404, 'Not found');
    await addRest(id, input, currentUser(res).name);
    res.json(toDeveloper(updated));
  });

  router.get('/developers/:id/documents', staff, async (req, res) => {
    const rows = await DocumentModel.find({ developerId: objectId(req.params.id) }).sort({ createdAt: -1 }).lean();
    const out: DeveloperDocument[] = rows.map((d) => ({ id: String(d._id), fileName: d.fileName, text: d.text, uploadedBy: d.uploadedBy, createdAt: d.createdAt.toISOString() }));
    res.json(out);
  });
  return router;
}
