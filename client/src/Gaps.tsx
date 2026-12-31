import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import type { Evidence, GapChoice, Match, Question, QuestionInput, Requirement } from '@resume/shared';
import { api } from './api.ts';
import type { Detail } from './Builder.tsx';
import { explain } from './Matches.tsx';
import { ErrorNote, Field } from './ui.tsx';

interface Gap { r: Requirement; e: Evidence }
type SaveGaps = (gaps: GapChoice[]) => Promise<unknown>;

/** Each requirement without a confirmed project: ask first, then propose an approach or leave it out. */
export function Gaps({ detail, gaps, busy, save }: { detail: Detail; gaps: Gap[]; busy: boolean; save: SaveGaps }) {
  const { resume, developer, request } = detail;
  const matches = useQuery({ queryKey: ['matches', request!.id], queryFn: () => api<Match[]>(`/requests/${request!.id}/matches`), enabled: gaps.length > 0 });
  // A saved choice can outlive its gap, for example once the developer confirms a project.
  const old = resume.gaps.filter((g) => g.choice === 'propose' && !gaps.some(({ r }) => r.text === g.requirement));
  if (!gaps.length && !old.length) return <section><h2>Nothing is missing</h2><p>Every requirement is shown by a confirmed project.</p></section>;
  const alsoShownBy = (r: Requirement) => {
    const i = request!.requirements.findIndex((x) => x.id === r.id);
    return (matches.data ?? []).filter((m) => m.developer.id !== developer.id && m.evidence[i]?.level === 'confirmed').map((m) => m.developer);
  };
  return (
    <section>
      <h2>Not shown by a confirmed project</h2>
      <p>Ask {developer.name} first. If the answer is no, propose how you would approach it, or leave it out.</p>
      <div className="panel list">
      {gaps.map(({ r, e }) => <GapRow key={r.id} r={r} e={e} detail={detail} busy={busy} save={save} others={alsoShownBy(r)} />)}
      {old.map((g) => <div className="stack" style={{ gap: 10 }} key={g.requirement}><strong>{g.requirement}</strong><p>A confirmed project shows this now, but the resume still has a proposed approach for it.</p>
        <div className="actions"><button disabled={busy} onClick={() => save(resume.gaps.filter((x) => x !== g))}>Remove the proposal</button></div></div>)}
      </div>
    </section>
  );
}

function GapRow({ r, e, detail, busy, save, others }: Gap & { detail: Detail; busy: boolean; save: SaveGaps; others: Match['developer'][] }) {
  const { resume, developer, questions } = detail;
  const [open, setOpen] = useState<'ask' | 'propose' | null>(null);
  const question = questions.find((q) => q.requirement === r.text);
  const choice = resume.gaps.find((g) => g.requirement === r.text);
  const choose = (next: GapChoice | null) => save([...resume.gaps.filter((g) => g.requirement !== r.text), ...(next ? [next] : [])]);
  return (
    <div className="stack" style={{ gap: 10 }} role="group" aria-label={r.text}>
      <div className="name"><strong>{r.text}{r.priority === 'nice' && ' (nice to have)'}</strong><span>{explain(e)}</span></div>
      {question && <p>{status(question, detail)}</p>}
      {others.length > 0 && <p>Also shown by {others.map((d, i) => <span key={d.id}>{i > 0 && ', '}<Link to={`/developers/${d.id}`}>{d.name}</Link></span>)}.</p>}
      {choice?.choice === 'leave_out' && <p>Left out of the resume.</p>}
      {choice?.choice === 'propose' && open !== 'propose' && <p className="idea"><b>Proposed approach:</b> {choice.text}</p>}
      {open === null && <div className="actions">
        {!question && <button disabled={busy} onClick={() => setOpen('ask')}>Ask {developer.name}</button>}
        {question && <button disabled={busy} onClick={() => setOpen('propose')}>{choice?.choice === 'propose' ? 'Edit the approach' : 'Propose an approach'}</button>}
        {choice ? <button className="link" disabled={busy} onClick={() => choose(null)}>{choice.choice === 'propose' ? 'Remove the approach' : 'Undo leave out'}</button>
          : <button className="link" disabled={busy} onClick={() => choose({ requirement: r.text, choice: 'leave_out' })}>Leave out</button>}
      </div>}
      {open === 'ask' && <Ask resumeId={resume.id} requirement={r.text} name={developer.name} close={() => setOpen(null)} />}
      {open === 'propose' && <Propose resumeId={resume.id} requirement={r.text} start={choice?.choice === 'propose' ? choice.text : ''} close={() => setOpen(null)}
        save={(text) => choose({ requirement: r.text, choice: 'propose', text })} />}
    </div>
  );
}

function status(q: Question, { developer, projects }: Detail): string {
  if (q.reply === 'no') return `${developer.name} has not worked with this.`;
  if (q.reply === 'will_build') return `${developer.name} plans to build a demo project for this.`;
  if (q.reply === null) return `Asked on ${new Date(q.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. Waiting for ${developer.name} to answer.`;
  const project = projects.find((p) => p.id === q.projectId);
  if (!project) return `${developer.name} answered, but the project has been deleted.`;
  return project.status === 'confirmed' ? `${project.name} is confirmed, but does not mention this requirement.` : `${developer.name} added ${project.name}. It can be used once they confirm it.`;
}

function Ask({ resumeId, requirement, name, close }: { resumeId: string; requirement: string; name: string; close: () => void }) {
  const client = useQueryClient();
  const [text, setText] = useState(`Have you used ${requirement} on a project? What was the project, and what did you do?`);
  const [idea, setIdea] = useState('');
  const draft = useMutation({
    mutationFn: () => api<Pick<QuestionInput, 'text' | 'idea'>>(`/resumes/${resumeId}/draft-question`, 'POST', { requirement }),
    onSuccess: (d) => { setText(d.text); setIdea(d.idea); },
  });
  const send = useMutation({
    mutationFn: () => api(`/resumes/${resumeId}/questions`, 'POST', { requirement, text, idea }),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['resume', resumeId] }); close(); },
  });
  const busy = draft.isPending || send.isPending;
  return (
    <form className="form panel inset" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
      <Field label={`Question for ${name}`}><textarea required rows={3} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <Field label="Project idea (optional)" hint={`${name} sees this as an example. It never goes on a resume.`}><textarea rows={4} value={idea} onChange={(e) => setIdea(e.target.value)} /></Field>
      <ErrorNote error={send.error ?? draft.error} />
      <div className="actions"><button className="primary" disabled={busy}>Send question</button>
        <button type="button" disabled={busy} onClick={() => draft.mutate()}>{draft.isPending ? 'Writing' : 'Draft with AI'}</button>
        <button type="button" className="link" onClick={close}>Cancel</button></div>
    </form>
  );
}

function Propose({ resumeId, requirement, start, save, close }: { resumeId: string; requirement: string; start: string; save: (text: string) => Promise<unknown>; close: () => void }) {
  const [text, setText] = useState(start);
  const draft = useMutation({
    mutationFn: () => api<{ text: string }>(`/resumes/${resumeId}/draft-proposal`, 'POST', { requirement }),
    onSuccess: (d) => setText(d.text),
  });
  const keep = useMutation({ mutationFn: () => save(text), onSuccess: close });
  const busy = draft.isPending || keep.isPending;
  return (
    <form className="form panel inset" onSubmit={(e) => { e.preventDefault(); keep.mutate(); }}>
      <Field label="How you would approach it" hint="Printed in its own section, which says it is not past project experience."><textarea required rows={7} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <ErrorNote error={keep.error ?? draft.error} />
      <div className="actions"><button className="primary" disabled={busy}>Put on the resume</button>
        <button type="button" disabled={busy} onClick={() => draft.mutate()}>{draft.isPending ? 'Writing' : 'Draft with AI'}</button>
        <button type="button" className="link" onClick={close}>Cancel</button></div>
    </form>
  );
}
