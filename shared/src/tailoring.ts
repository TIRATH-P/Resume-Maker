import type { Developer, Project } from './index.ts';
import type { Resume } from './requests.ts';

/** AI wording for one resume. The library is never changed. Revisions show which text the AI worked from. */
export interface Tailored {
  synopsis: { lines: string[]; developerRevision: number; projects: { id: string; revision: number }[] } | null;
  projects: { id: string; revision: number; description: string; keep: number[] }[];
  /** AI sentences that failed the check, with the words that had no source. */
  rejected: { text: string; words: string[] }[];
}

/** AI wording is dropped as soon as anything it was based on changes or loses its confirmation. */
export function currentWording(tailored: Tailored | null, developer: Pick<Developer, 'revision'>, projects: Project[]) {
  const same = (x: { id: string; revision: number }) => projects.some((p) => p.id === x.id && p.revision === x.revision && p.status === 'confirmed');
  const s = tailored?.synopsis;
  return {
    synopsis: s && s.developerRevision === developer.revision && s.projects.every(same) ? s.lines : null,
    projects: (tailored?.projects ?? []).filter(same),
  };
}

/** What will be printed: AI wording where the BDE left it on, and the library text everywhere else. */
export function wordingInUse(resume: Pick<Resume, 'tailored' | 'aiWording' | 'synopsis'>, developer: Pick<Developer, 'revision' | 'synopsis'>, projects: Project[]) {
  const now = currentWording(resume.tailored, developer, projects);
  const byId = new Map(now.projects.filter((p) => resume.aiWording.projectIds.includes(p.id)).map((p) => [p.id, p]));
  return {
    synopsis: (resume.aiWording.synopsis && now.synopsis) || resume.synopsis.filter((s) => developer.synopsis.includes(s)),
    project<T extends Project>(p: T): T {
      const ai = byId.get(p.id);
      return ai ? { ...p, description: ai.description, responsibilities: ai.keep.map((i) => p.responsibilities[i]!) } : p;
    },
  };
}
