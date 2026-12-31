import { z } from 'zod';
import type { DeveloperInput, ProjectInput } from './index.ts';
import type { Tailored } from './tailoring.ts';

const text = (max: number) => z.string().trim().max(max);

export const JD_LIMIT = 50_000;
export const jdInput = z.object({ jdText: text(JD_LIMIT).min(20, 'Add the job description first') });

export const requirementInput = z.object({
  id: z.string().min(1).max(40),
  text: text(300).min(1, 'Describe the requirement'),
  priority: z.enum(['must', 'nice']),
  /** Any one of these names counts as meeting the requirement. */
  anyOf: z.array(text(100).min(1)).min(1, 'Add at least one skill to look for').max(15),
  quote: text(500),
});
export type Requirement = z.infer<typeof requirementInput>;

export const requestInput = z.object({
  client: text(150).min(1, 'Client is required'),
  dueDate: z.union([z.literal(''), z.iso.date()]),
  role: text(200),
  minYears: z.number().min(0).max(60).nullable(),
  jdText: jdInput.shape.jdText,
  requirements: z
    .array(requirementInput)
    .min(1, 'Add at least one requirement')
    .max(60)
    .refine((r) => new Set(r.map((x) => x.id)).size === r.length, 'Requirement ids must be unique'),
});
export type RequestInput = z.infer<typeof requestInput>;

/** What the AI returns. Ids are added by the server. */
export const extraction = z.object({
  role: z.string().describe('Job title asked for, or an empty string'),
  minYears: z.number().nullable().describe('Minimum years of experience, or null if not stated'),
  requirements: z.array(
    z.object({
      text: z.string().describe('The requirement in a few words, for example "PostgreSQL"'),
      priority: z.enum(['must', 'nice']),
      anyOf: z.array(z.string()).describe('Names that would show this skill on a resume: the name itself, common short or long forms, and alternatives the client accepts'),
      quote: z.string().describe('The exact words in the job description this came from'),
    }),
  ),
});
export type Extraction = z.infer<typeof extraction>;

export interface ExtractResult {
  role: string;
  minYears: number | null;
  requirements: Requirement[];
}
export interface ClientRequest extends RequestInput {
  id: string;
  revision: number;
}
export interface RequestSummary {
  id: string;
  client: string;
  role: string;
  dueDate: string;
  requirementCount: number;
  /** A PDF or DOCX has been made for this request. */
  resumeMade: boolean;
}

export const newResumeInput = z.object({
  developerId: z.string().regex(/^[a-f0-9]{24}$/),
  requestId: z.string().regex(/^[a-f0-9]{24}$/).nullable(),
});
/** Requirements are matched by their text, because ids are reused when a job description is read again. */
export const gapInput = z.discriminatedUnion('choice', [
  z.object({ requirement: text(300).min(1), choice: z.literal('leave_out') }),
  z.object({ requirement: text(300).min(1), choice: z.literal('propose'), text: text(2000).min(1, 'Write the approach') }),
]);
export type GapChoice = z.infer<typeof gapInput>;

/** An invented example of what could be built for the client. It has no role or responsibilities, because nobody has done it. */
export const sampleInput = z.object({
  name: text(200).min(1, 'Name the sample project'),
  description: text(2000).min(1, 'Describe the sample project'),
  features: z.array(text(500).min(1)).max(12),
  technologies: z.array(text(100).min(1)).max(30),
  /** Requirements it relates to, by their text. */
  covers: z.array(text(300)).max(60),
  onResume: z.boolean(),
});
export type SampleProject = z.infer<typeof sampleInput>;

const objectIds = z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(60);
export const resumeInput = z.object({
  title: text(150).min(1, 'Title is required'),
  synopsis: z.array(z.string().max(1000)).max(60),
  projectIds: objectIds.refine((ids) => new Set(ids).size === ids.length, 'A project can appear only once'),
  gaps: z.array(gapInput).max(60).refine((g) => new Set(g.map((x) => x.requirement)).size === g.length, 'Choose one option per requirement').optional(),
  samples: z.array(sampleInput).max(3).optional(),
  /** Which parts use the AI wording. */
  aiWording: z.object({ synopsis: z.boolean(), projectIds: objectIds }).optional(),
});
export type ResumeInput = z.infer<typeof resumeInput>;
export interface Resume extends Omit<Required<ResumeInput>, 'samples'> {
  /** Null means they have not been written yet. */
  samples: SampleProject[] | null;
  tailored: Tailored | null;
  id: string;
  developerId: string;
  requestId: string | null;
  revision: number;
}

export const exportInput = z.object({ format: z.enum(['pdf', 'docx']), revision: z.number().int().min(0) });
export interface ExportInfo {
  id: string;
  fileName: string;
  createdAt: string;
  createdBy: string;
}

/** Everything printed on a resume. A copy is stored with each export. */
export interface ResumeContent extends DeveloperInput {
  projects: ProjectInput[];
  /** Ideas for the client's project. The template says they are not past work. */
  proposals: { requirement: string; text: string }[];
  /** Invented examples. The template says they are not past work. */
  samples: Pick<SampleProject, 'name' | 'description' | 'features' | 'technologies'>[];
}
