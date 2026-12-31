import type { Developer, DeveloperSummary, Project } from './index.ts';
import type { Requirement } from './requests.ts';

/** confirmed: a confirmed project shows it. unconfirmed: only an unconfirmed one does. listed: named in skills only. */
export type Level = 'confirmed' | 'unconfirmed' | 'listed' | 'none';
export interface Evidence {
  requirementId: string;
  level: Level;
  projects: string[];
}
export interface Match {
  developer: DeveloperSummary;
  evidence: Evidence[];
  mustCovered: number;
  mustTotal: number;
  niceCovered: number;
}

function words(name: string): string[] {
  const all = name.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(Boolean);
  const cleaned = all
    .filter((w) => w !== 'js' || all.length === 1)
    .map((w) => (w.length > 4 && w.endsWith('js') ? w.slice(0, -2) : w))
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  return cleaned.length ? cleaned : all;
}

/** Whole words only: "Java" is not found in "JavaScript", and "React" is found in "React.js". */
export function mentions(item: string, term: string): boolean {
  const have = words(item);
  const want = words(term);
  return want.length > 0 && have.some((_, i) => want.every((w, j) => have[i + j] === w));
}

/** Free text needs the same capitals for single words, so "Go" and "REST" don't match "go" and "rest". */
export function inText(text: string, term: string): boolean {
  const escaped = term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped !== '' && new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}+#])`, /[\s-]/.test(term.trim()) ? 'iu' : 'u').test(text);
}

type Work = Pick<Project, 'name' | 'status' | 'technologies' | 'description' | 'responsibilities'>;

export function shows(project: Work, requirement: Pick<Requirement, 'anyOf'>): boolean {
  const text = [project.description, ...project.responsibilities].join('\n');
  return requirement.anyOf.some((term) => project.technologies.some((t) => mentions(t, term)) || inText(text, term));
}

export function findEvidence(requirement: Requirement, developer: Pick<Developer, 'skills'>, projects: Work[]): Evidence {
  const found = projects.filter((p) => shows(p, requirement));
  const confirmed = found.filter((p) => p.status === 'confirmed');
  const listed = developer.skills.some((g) => g.items.some((s) => requirement.anyOf.some((term) => mentions(s, term))));
  const level: Level = confirmed.length ? 'confirmed' : found.length ? 'unconfirmed' : listed ? 'listed' : 'none';
  return { requirementId: requirement.id, level, projects: (confirmed.length ? confirmed : found).map((p) => p.name) };
}

/** Must-haves count first, then nice-to-haves. Ties keep the library order. */
export function rankProjects<T extends Work>(projects: T[], requirements: Requirement[]): T[] {
  const score = (p: T) => requirements.reduce((n, r) => n + (shows(p, r) ? (r.priority === 'must' ? 100 : 1) : 0), 0);
  return projects.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s - a.s).map((x) => x.p);
}

export function matchDeveloper(developer: Developer, projects: Project[], requirements: Requirement[]): Match {
  const evidence = requirements.map((r) => findEvidence(r, developer, projects));
  const covered = (priority: Requirement['priority']) => requirements.filter((r, i) => r.priority === priority && evidence[i]!.level === 'confirmed').length;
  return {
    developer: {
      id: developer.id, name: developer.name, title: developer.title, experience: developer.experience, availability: developer.availability,
      projectCount: projects.length, confirmedCount: projects.filter((p) => p.status === 'confirmed').length,
    },
    evidence,
    mustCovered: covered('must'),
    mustTotal: requirements.filter((r) => r.priority === 'must').length,
    niceCovered: covered('nice'),
  };
}

export function rankMatches(matches: Match[]): Match[] {
  const pending = (m: Match) => m.evidence.filter((e) => e.level === 'unconfirmed').length;
  return [...matches].sort((a, b) => b.mustCovered - a.mustCovered || b.niceCovered - a.niceCovered || pending(b) - pending(a) || a.developer.name.localeCompare(b.developer.name));
}
