import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { developerInput, loginInput, projectInput, revisionInput, userInput } from '@resume/shared';
import type { DeveloperDetail, DeveloperSummary } from '@resume/shared';
import { aiRunner } from './ai.ts';
import type { Ask } from './ai.ts';
import { COOKIE, SESSION_MS, allow, checkPassword, currentUser, hashPassword, requireUser, signSession, toUser } from './auth.ts';
import { HttpError, objectId, onError } from './http.ts';
import { DeveloperModel, ProjectModel, UserModel } from './models.ts';
import { STALE, findDeveloper, findProject, toDeveloper, toProject } from './records.ts';
import { libraryRoutes } from './libraryRoutes.ts';
import { questionRoutes } from './questionRoutes.ts';
import { requestRoutes } from './requestRoutes.ts';
import { resumeRoutes } from './resumeRoutes.ts';

export interface AppConfig {
  jwtSecret: string;
  secureCookies: boolean;
  loginLimit?: number;
  /** Null when no AI key is set. */
  ask?: Ask | null;
}

export function createApp(config: AppConfig) {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const api = express.Router();
  app.use('/api', api);
  const cookie = { httpOnly: true, sameSite: 'strict', secure: config.secureCookies, path: '/' } as const;

  // Hashing against a dummy keeps the response time the same for unknown emails.
  const dummyHash = hashPassword('no such account');
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: config.loginLimit ?? 20, skipSuccessfulRequests: true,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
  });
  api.post('/auth/login', limiter, async (req, res) => {
    const { email, password } = loginInput.parse(req.body);
    const user = await UserModel.findOne({ email }).lean();
    const ok = await checkPassword(password, user?.passwordHash ?? (await dummyHash));
    if (!user || !ok) throw new HttpError(401, 'Email or password is wrong');
    res.cookie(COOKIE, signSession(String(user._id), config.jwtSecret), { ...cookie, maxAge: SESSION_MS });
    res.json(toUser(user));
  });
  api.post('/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE, cookie).status(204).end();
  });

  api.use(requireUser(config.jwtSecret));
  api.get('/auth/me', (_req, res) => void res.json(currentUser(res)));

  api.get('/users', allow('admin'), async (_req, res) => {
    res.json((await UserModel.find().sort({ name: 1 }).lean()).map(toUser));
  });
  api.post('/users', allow('admin'), async (req, res) => {
    const { password, ...input } = userInput.parse(req.body);
    if (input.developerId && !(await DeveloperModel.exists({ _id: input.developerId }))) throw new HttpError(400, 'That developer does not exist');
    const user = await UserModel.create({ ...input, passwordHash: await hashPassword(password) });
    res.status(201).json(toUser(user));
  });

  const canSee = (res: express.Response, developerId: string) => {
    const user = currentUser(res);
    if (user.role === 'developer' && user.developerId !== developerId) throw new HttpError(404, 'Not found');
  };

  api.get('/developers', allow('admin', 'bde'), async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    let filter = {};
    if (q) {
      const match = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const fromProjects = await ProjectModel.distinct('developerId', { $or: [{ technologies: match }, { name: match }] });
      filter = { $or: [{ name: match }, { title: match }, { 'skills.items': match }, { _id: { $in: fromProjects } }] };
    }
    const devs = await DeveloperModel.find(filter).sort({ name: 1 }).lean();
    const counts = await ProjectModel.aggregate<{ _id: unknown; total: number; confirmed: number }>([
      { $match: { developerId: { $in: devs.map((d) => d._id) } } },
      { $group: { _id: '$developerId', total: { $sum: 1 }, confirmed: { $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] } } } },
    ]);
    const byId = new Map(counts.map((c) => [String(c._id), c]));
    const rows: DeveloperSummary[] = devs.map((d) => ({
      id: String(d._id), name: d.name, title: d.title, experience: d.experience, availability: d.availability ?? null,
      projectCount: byId.get(String(d._id))?.total ?? 0, confirmedCount: byId.get(String(d._id))?.confirmed ?? 0,
    }));
    res.json(rows);
  });
  api.post('/developers', allow('admin', 'bde'), async (req, res) => {
    const created = await DeveloperModel.create(developerInput.parse(req.body));
    res.status(201).json(toDeveloper((await findDeveloper(String(created._id)))!));
  });
  api.get('/developers/:id', async (req, res) => {
    const id = objectId(req.params.id);
    canSee(res, id);
    const developer = await findDeveloper(id);
    if (!developer) throw new HttpError(404, 'Not found');
    const projects = await ProjectModel.find({ developerId: id }).sort({ createdAt: 1, _id: 1 }).lean();
    const detail: DeveloperDetail = { developer: toDeveloper(developer), projects: projects.map(toProject) };
    res.json(detail);
  });
  api.put('/developers/:id', async (req, res) => {
    const id = objectId(req.params.id);
    canSee(res, id);
    const { revision } = revisionInput.parse(req.body);
    const updated = await DeveloperModel.findOneAndUpdate(
      { _id: id, revision }, { $set: developerInput.parse(req.body), $inc: { revision: 1 } }, { returnDocument: 'after' },
    ).lean();
    if (!updated) throw (await findDeveloper(id)) ? new HttpError(409, STALE) : new HttpError(404, 'Not found');
    res.json(toDeveloper(updated));
  });

  api.post('/developers/:id/projects', async (req, res) => {
    const id = objectId(req.params.id);
    canSee(res, id);
    if (!(await DeveloperModel.exists({ _id: id }))) throw new HttpError(404, 'Not found');
    const created = await ProjectModel.create({ ...projectInput.parse(req.body), developerId: id, status: 'draft' });
    res.status(201).json(toProject((await findProject(String(created._id)))!));
  });

  const loadProject = async (req: express.Request, res: express.Response) => {
    const project = await findProject(objectId(req.params.id));
    if (!project) throw new HttpError(404, 'Not found');
    canSee(res, String(project.developerId));
    return project;
  };
  api.put('/projects/:id', async (req, res) => {
    const project = await loadProject(req, res);
    const { revision } = revisionInput.parse(req.body);
    // Any edit removes the confirmation: the developer confirmed the old text, not this one.
    const updated = await ProjectModel.findOneAndUpdate(
      { _id: project._id, revision },
      {
        $set: { ...projectInput.parse(req.body), status: project.status === 'draft' ? 'draft' : 'needs_check', confirmedBy: null, confirmedAt: null },
        $inc: { revision: 1 },
      },
      { returnDocument: 'after' },
    ).lean();
    if (!updated) throw new HttpError(409, STALE);
    res.json(toProject(updated));
  });
  api.post('/projects/:id/confirm', allow('developer'), async (req, res) => {
    const project = await loadProject(req, res);
    const { revision } = revisionInput.parse(req.body);
    const updated = await ProjectModel.findOneAndUpdate(
      { _id: project._id, revision },
      { $set: { status: 'confirmed', confirmedBy: currentUser(res).id, confirmedAt: new Date() }, $inc: { revision: 1 } },
      { returnDocument: 'after' },
    ).lean();
    if (!updated) throw new HttpError(409, STALE);
    res.json(toProject(updated));
  });

  const runAi = aiRunner(config.ask ?? null);
  api.use(questionRoutes(runAi, canSee));
  api.use(libraryRoutes(runAi));
  api.use(allow('admin', 'bde'), requestRoutes(runAi), resumeRoutes(runAi));
  api.use(() => {
    throw new HttpError(404, 'Not found');
  });
  app.use(onError);
  return app;
}
