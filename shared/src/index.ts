import { z } from 'zod';

export const ROLES = ['admin', 'bde', 'developer'] as const;
export type Role = (typeof ROLES)[number];

const text = (max: number) => z.string().trim().max(max);
const required = (max: number, label: string) => text(max).min(1, `${label} is required`);
const lines = (max: number) => z.array(required(max, 'Entry')).max(60);

export const loginInput = z.object({
  email: z.string().trim().toLowerCase().max(200),
  password: z.string().max(200),
});

export const userInput = z
  .object({
    name: required(100, 'Name'),
    email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email')),
    password: z.string().min(12, 'Use at least 12 characters').max(200),
    role: z.enum(ROLES),
    developerId: z.string().regex(/^[a-f0-9]{24}$/).nullable().default(null),
  })
  .refine((u) => (u.role === 'developer') === (u.developerId !== null), {
    message: 'Link developer accounts, and only those, to a developer profile',
    path: ['developerId'],
  });

export const developerInput = z.object({
  name: required(100, 'Name'),
  title: required(150, 'Title'),
  experience: text(50),
  education: text(200),
  synopsis: lines(1000),
  certifications: z
    .array(
      z.object({
        name: required(200, 'Certificate name'),
        url: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Use an http or https link' })]),
      }),
    )
    .max(60),
  skills: z.array(z.object({ group: required(100, 'Skill group'), items: lines(200) })).max(30),
  aiTools: z
    .array(z.object({ name: required(100, 'Tool name'), usage: text(1000), level: text(50) }))
    .max(30),
});
export type DeveloperInput = z.infer<typeof developerInput>;

export const projectInput = z.object({
  name: required(200, 'Project name'),
  role: required(150, 'Role'),
  description: required(5000, 'Description'),
  responsibilities: lines(1000),
  technologies: lines(200).min(1, 'Add at least one technology'),
  kind: z.enum(['client', 'demo']),
});
export type ProjectInput = z.infer<typeof projectInput>;

export const PROJECT_STATUSES = ['draft', 'needs_check', 'confirmed'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const revisionInput = z.object({ revision: z.number().int().min(0) });

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  developerId: string | null;
}
export interface Developer extends DeveloperInput {
  id: string;
  revision: number;
}
export interface Project extends ProjectInput {
  id: string;
  developerId: string;
  status: ProjectStatus;
  revision: number;
  confirmedAt: string | null;
}
export interface DeveloperSummary {
  id: string;
  name: string;
  title: string;
  experience: string;
  projectCount: number;
  confirmedCount: number;
}
export interface DeveloperDetail {
  developer: Developer;
  projects: Project[];
}

export const requirementRef = z.object({ requirement: text(300).min(1) });
export const questionInput = z.object({
  requirement: text(300).min(1),
  text: text(1000).min(1, 'Write a question'),
  /** An example only. It is shown to the developer and never copied into a project. */
  idea: text(1000),
});
export type QuestionInput = z.infer<typeof questionInput>;

export const answerInput = z.discriminatedUnion('reply', [
  z.object({ reply: z.literal('no') }),
  z.object({ reply: z.literal('will_build') }),
  z.object({
    reply: z.literal('did_it'),
    name: projectInput.shape.name,
    role: projectInput.shape.role,
    kind: projectInput.shape.kind,
    what: text(3000).min(20, 'Say a little more about what it was'),
    did: text(3000).min(20, 'Say a little more about what you did'),
    technologies: projectInput.shape.technologies,
  }),
]);
export type AnswerInput = z.infer<typeof answerInput>;
export type Reply = AnswerInput['reply'];

export interface Question extends QuestionInput {
  id: string;
  requestId: string;
  reply: Reply | null;
  projectId: string | null;
  askedBy: string;
  createdAt: string;
}

/** "React.js", "ReactJS" and "react" compare as equal. */
export function skillKey(name: string): string {
  const s = name.toLowerCase().trim();
  const base = s.replace(/[\s.]*js$/, '').replace(/[\s._-]+/g, '');
  return base || s;
}

/** "Retrieval-Augmented Generation (RAG)" is also known by each of its two parts. */
function skillKeys(name: string): string[] {
  const parts = /^(.+?)\s*\(([^()]+)\)$/.exec(name.trim());
  return [name, ...(parts ? [parts[1]!, parts[2]!] : [])].map(skillKey);
}

/** Things a person should look at before a resume uses this profile. */
export function findIssues(developer: Pick<DeveloperInput, 'skills'>, projects: Pick<ProjectInput, 'name' | 'technologies'>[]): string[] {
  const issues: string[] = [];
  const listed = new Set(developer.skills.flatMap((g) => g.items).flatMap(skillKeys));
  const missing = new Map<string, string>();
  for (const p of projects) {
    const seen = new Map<string, string>();
    for (const t of p.technologies) {
      const key = skillKey(t);
      const before = seen.get(key);
      if (before) issues.push(`${p.name} lists the same technology twice: ${before} and ${t}.`);
      seen.set(key, t);
      if (!skillKeys(t).some((k) => listed.has(k)) && !missing.has(key)) missing.set(key, t);
    }
  }
  if (missing.size) issues.unshift(`Used in projects but missing from skills: ${[...missing.values()].join(', ')}.`);
  return issues;
}

export * from './requests.ts';
export * from './matching.ts';
export * from './tailoring.ts';
