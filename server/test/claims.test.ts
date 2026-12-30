import { describe, expect, it } from 'vitest';
import { claimsPastWork, copiesIdea, unsupported } from '../src/claims.ts';

const source = 'Built a React.js dashboard for 1,200 users with Node.js REST APIs and PostgreSQL. Tested with Playwright.';
const terms = ['React.js', 'Kubernetes', 'Go', 'PostgreSQL', 'LangChain', 'HIPAA'];
const check = (text: string) => unsupported(text, source, terms);

describe('checking AI wording against its source', () => {
  it('accepts rewording, reordering and other spellings', () => {
    for (const text of ['Tested a React dashboard with Playwright.', 'Dashboard for 1200 users, built on PostgreSQL and NodeJS.', 'Ready to go: a React.js dashboard.', "PostgreSQL's data is served through a REST API."]) expect(check(text), text).toEqual([]);
  });
  it('catches added tools, names, numbers and seniority', () => {
    for (const [text, word] of [
      ['Ran the dashboard on kubernetes.', 'Kubernetes'], ['Wrote services in Go.', 'Go'], ['Built for Contoso with React.', 'Contoso'],
      ['Served 5,000 users.', '5000'], ['Served five thousand users.', 'thousand'], ['Led the React team.', 'Led'], ['Expert in React.', 'Expert'],
      ['LangChain powers the dashboard.', 'LangChain'], ['Followed HIPAA rules.', 'HIPAA'], ['Used gRPC throughout.', 'gRPC'],
    ]) expect(check(text!), text).toContain(word);
  });
});

it('keeps proposals about the future', () => {
  expect(claimsPastWork('We would build an MCP server in small steps and test each tool against sample data.')).toBe(false);
  for (const text of ['We have built this before.', 'Our experience with MCP helps.', 'We previously delivered such a server.', 'Based on 5 years of work.']) expect(claimsPastWork(text), text).toBe(true);
});

it('recognises an idea copied back as an answer', () => {
  const idea = 'You could build an assistant that searches policy documents with RAG and reaches internal tools through an MCP server.';
  expect(copiesIdea('I built an assistant that searches policy documents with RAG and reaches internal tools.', idea)).toBe(true);
  expect(copiesIdea('An MCP server that lets our support team query order status from the shop database.', idea)).toBe(false);
  expect(copiesIdea('Anything at all goes here.', '')).toBe(false);
});
