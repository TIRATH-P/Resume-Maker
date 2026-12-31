import type { Developer, Project, Question, Reply } from '@resume/shared';
import type { Types } from 'mongoose';
import { DeveloperModel, ProjectModel } from './models.ts';

export const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

type DevDoc = NonNullable<Awaited<ReturnType<typeof findDeveloper>>>;
export const findDeveloper = (id: string) => DeveloperModel.findById(id).lean();
export const toDeveloper = (d: DevDoc): Developer => ({
  id: String(d._id), name: d.name, title: d.title, experience: d.experience, education: d.education,
  synopsis: d.synopsis,
  certifications: d.certifications.map((c) => ({ name: c.name, url: c.url })),
  skills: d.skills.map((s) => ({ group: s.group, items: s.items })),
  aiTools: d.aiTools.map((a) => ({ name: a.name, usage: a.usage, level: a.level })),
  availability: d.availability ?? null,
  revision: d.revision,
});

type ProjectDoc = NonNullable<Awaited<ReturnType<typeof findProject>>>;
export const findProject = (id: string) => ProjectModel.findById(id).lean();
export const toProject = (p: ProjectDoc): Project => ({
  id: String(p._id), developerId: String(p.developerId), name: p.name, role: p.role, description: p.description,
  responsibilities: p.responsibilities, technologies: p.technologies, kind: p.kind, status: p.status,
  revision: p.revision, confirmedAt: iso(p.confirmedAt),
});

export const STALE = 'Someone changed this since you opened it. Reload and try again.';

interface QuestionDoc {
  _id: unknown; requestId: Types.ObjectId; requirement: string; text: string; idea: string;
  reply?: Reply | null; projectId?: Types.ObjectId | null; askedBy: string; createdAt: Date;
}
export const toQuestion = (q: QuestionDoc): Question => ({
  id: String(q._id), requestId: String(q.requestId), requirement: q.requirement, text: q.text, idea: q.idea,
  reply: q.reply ?? null, projectId: q.projectId ? String(q.projectId) : null, askedBy: q.askedBy, createdAt: q.createdAt.toISOString(),
});

/** Every tool named anywhere in the library. AI wording is checked against these. */
export async function knownTerms(): Promise<string[]> {
  const [skills, technologies] = await Promise.all([DeveloperModel.distinct('skills.items'), ProjectModel.distinct('technologies')]);
  return [...new Set([...skills, ...technologies] as string[])];
}
