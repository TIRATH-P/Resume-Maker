import { z } from 'zod';
import { skillKey } from './index.ts';
import type { DeveloperInput, ProjectInput } from './index.ts';

export const AVAILABILITY = ['bench', 'on_project'] as const;
export type Availability = (typeof AVAILABILITY)[number];
export const availabilityInput = z.object({ availability: z.enum(AVAILABILITY) });

export interface ReadProfile {
  profile: DeveloperInput;
  projects: ProjectInput[];
  /** Things AI returned that the document does not back up, or that were incomplete. */
  dropped: string[];
}
export interface DeveloperDocument {
  id: string;
  fileName: string;
  text: string;
  uploadedBy: string;
  createdAt: string;
}

/** Adds what a new document says to a profile. Nothing already there is changed or removed. */
export function mergeProfile(old: DeveloperInput, add: DeveloperInput): DeveloperInput {
  const same = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const fresh = <T>(have: T[], more: T[], key: (x: T) => string) => {
    const seen = new Set(have.map(key));
    return [...have, ...more.filter((x) => !seen.has(key(x)) && seen.add(key(x)))];
  };
  const known = new Set(old.skills.flatMap((g) => g.items).map(skillKey));
  const skills = old.skills.map((g) => ({ ...g, items: [...g.items] }));
  for (const { group, items } of add.skills) {
    const more = items.filter((i) => !known.has(skillKey(i)) && known.add(skillKey(i)));
    if (!more.length) continue;
    const target = skills.find((g) => same(g.group) === same(group));
    if (target) target.items.push(...more);
    else skills.push({ group, items: more });
  }
  return {
    name: old.name, title: old.title || add.title, experience: old.experience || add.experience, education: old.education || add.education,
    synopsis: fresh(old.synopsis, add.synopsis, same),
    certifications: fresh(old.certifications, add.certifications, (c) => same(c.name)),
    skills,
    aiTools: fresh(old.aiTools, add.aiTools, (t) => same(t.name)),
  };
}
