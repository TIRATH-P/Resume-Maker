import { describe, expect, it } from 'vitest';
import { developerInput, findIssues, projectInput, skillKey } from '@resume/shared';
import { tirath, tirathProjects } from '../src/seedData.ts';

describe('library checks', () => {
  it('treats spelling variants as one skill', () => {
    for (const s of ['React', 'react.js', 'ReactJS']) expect(skillKey(s)).toBe('react');
    expect(skillKey('JS')).toBe('js');
    expect(skillKey('C++')).not.toBe(skillKey('C'));
  });
  it('finds the known mistakes in the sample resume', () => {
    const issues = findIssues(tirath, tirathProjects);
    expect(issues[0]).toMatch(/FastAPI/);
    expect(issues[0]).toMatch(/LangChain/);
    expect(issues[0]).toMatch(/ElevenLabs/);
    expect(issues[0]).not.toMatch(/RAG|Docker/);
    expect(issues).toContain('TenFunds lists the same technology twice: React and React.js.');
  });
  it('keeps every section of the sample resume', () => {
    expect(developerInput.parse(tirath)).toEqual(tirath);
    expect(tirathProjects.map((p) => projectInput.parse(p))).toEqual(tirathProjects);
    expect([tirathProjects.length, tirath.synopsis.length, tirath.certifications.length, tirath.skills.length, tirath.aiTools.length]).toEqual([8, 16, 9, 8, 4]);
  });
  it('rejects script links', () => {
    expect(developerInput.safeParse({ ...tirath, certifications: [{ name: 'x', url: 'javascript:alert(1)' }] }).success).toBe(false);
  });
});
