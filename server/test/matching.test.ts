import { describe, expect, it, vi } from 'vitest';
import { findEvidence, mentions, rankProjects } from '@resume/shared';
import type { Requirement } from '@resume/shared';
import { firstToAnswer } from '../src/ai.ts';
import type { Ask, Task } from '../src/ai.ts';
import { cleanExtraction } from '../src/aiTasks.ts';
import { tirath, tirathProjects } from '../src/seedData.ts';

const need = (...anyOf: string[]): Requirement => ({ id: 'r', text: anyOf[0]!, priority: 'must', anyOf, quote: '' });
const confirmed = tirathProjects.map((p) => ({ ...p, status: 'confirmed' as const }));
const level = (...anyOf: string[]) => findEvidence(need(...anyOf), tirath, confirmed).level;

describe('matching', () => {
  it('compares whole words and common spellings', () => {
    for (const [item, term] of [['React.js', 'React'], ['ReactJS', 'react.js'], ['Retrieval-Augmented Generation (RAG)', 'RAG'], ['REST APIs', 'REST API'], ['Node.js', 'NodeJS']]) expect(mentions(item!, term!), `${item} / ${term}`).toBe(true);
    for (const [item, term] of [['JavaScript', 'Java'], ['PostgreSQL', 'SQL'], ['React', 'React Native'], ['C++', 'C'], ['Next.js', '']]) expect(mentions(item!, term!), `${item} / ${term}`).toBe(false);
  });
  it('tells project evidence from skills that are only listed', () => {
    expect(level('RAG', 'Retrieval-Augmented Generation')).toBe('confirmed');
    expect(level('AWS')).toBe('confirmed');
    expect(level('Playwright')).toBe('confirmed');
    expect(level('Speech-to-text')).toBe('confirmed');
    expect(level('MCP', 'Model Context Protocol')).toBe('listed');
    expect(level('HIPAA')).toBe('none');
    expect(level('Kubernetes')).toBe('none');
    expect(level('Go', 'Golang')).toBe('none');
  });
  it('does not count unconfirmed projects', () => {
    const found = findEvidence(need('LangChain'), tirath, tirathProjects.map((p) => ({ ...p, status: 'needs_check' as const })));
    expect(found).toMatchObject({ level: 'unconfirmed', projects: [expect.stringMatching(/^CarVault/)] });
  });
  it('puts the best matching projects first', () => {
    expect(rankProjects(confirmed, [need('AWS'), { ...need('PostgreSQL'), priority: 'nice' }])[0]!.name).toBe('TenFunds');
  });
});

describe('cleaning the AI reply', () => {
  it('drops quotes that are not in the text, blanks and impossible years', () => {
    const r = cleanExtraction({ role: ' Dev ', minYears: 400, requirements: [
      { text: 'RAG', priority: 'must', anyOf: ['RAG', 'RAG', ' '], quote: 'RAG   over\ndocuments' },
      { text: 'Go', priority: 'nice', anyOf: [], quote: 'made up' },
      { text: ' ', priority: 'must', anyOf: ['x'], quote: '' },
    ] }, 'We need RAG over documents.');
    expect(r).toEqual({ role: 'Dev', minYears: null, requirements: [
      { id: 'r1', text: 'RAG', priority: 'must', anyOf: ['RAG'], quote: 'RAG   over\ndocuments' },
      { id: 'r2', text: 'Go', priority: 'nice', anyOf: ['Go'], quote: '' },
    ] });
  });
});

describe('falling back to a second model', () => {
  const jd = {} as Task<unknown>;
  const answer = { result: { role: '', minYears: null, requirements: [] }, run: { model: 'light', inputTokens: 1, outputTokens: 1 } };
  const fail = (status?: number): Ask => async () => { throw Object.assign(new Error('x'), { status }); };
  it('uses the second when the first is slow or busy, but not when the key is wrong', async () => {
    let calls = 0;
    const light = (async () => { calls++; return answer; }) as unknown as Ask;
    expect((await firstToAnswer([fail(), light])(jd)).run.model).toBe('light');
    expect((await firstToAnswer([fail(429), light])(jd)).run.model).toBe('light');
    await expect(firstToAnswer([fail(401), light])(jd)).rejects.toMatchObject({ status: 401 });
    expect(calls).toBe(2);
  });
  it('skips a model that just failed, then tries it again after five minutes', async () => {
    vi.useFakeTimers();
    const first = vi.fn(fail()) as unknown as Ask;
    const read = firstToAnswer([first, (async () => answer) as unknown as Ask]);
    await read(jd);
    await read(jd);
    expect(first).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(301_000);
    await read(jd);
    expect(first).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});
