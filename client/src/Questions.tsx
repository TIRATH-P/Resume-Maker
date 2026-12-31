import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { AnswerInput, Developer, Project, ProjectInput, Question } from '@resume/shared';
import { api } from './api.ts';
import { ErrorNote, Field, toItems } from './ui.tsx';

/** What BDEs have asked this developer. Shown only to the developer. */
export function Questions({ developer, projects, onAnswered }: { developer: Developer; projects: Project[]; onAnswered: () => void }) {
  const questions = useQuery({ queryKey: ['questions', developer.id], queryFn: () => api<Question[]>(`/developers/${developer.id}/questions`) });
  const unconfirmed = (q: Question) => projects.find((p) => p.id === q.projectId && p.status !== 'confirmed');
  const open = (questions.data ?? []).filter((q) => q.reply === null || q.reply === 'will_build');
  const written = (questions.data ?? []).map(unconfirmed).filter((p) => p !== undefined);
  if (questions.error) return <ErrorNote error={questions.error} />;
  if (!open.length && !written.length) return null;
  return (
    <section>
      <h2>Questions for you</h2>
      {written.map((p) => <p className="notice" key={p.id}>{p.name} was written from your answer. Read it under Projects, correct anything that is wrong, then confirm it.</p>)}
      {open.length > 0 && <div className="panel list">{open.map((q) => <Item key={q.id} q={q} title={developer.title} onAnswered={onAnswered} />)}</div>}
    </section>
  );
}

function Item({ q, title, onAnswered }: { q: Question; title: string; onAnswered: () => void }) {
  const client = useQueryClient();
  const [writing, setWriting] = useState(false);
  const planned = q.reply === 'will_build';
  const [f, setF] = useState({ name: '', role: title, kind: (planned ? 'demo' : 'client') as ProjectInput['kind'], what: '', did: '', technologies: '' });
  const answer = useMutation({
    mutationFn: (a: AnswerInput) => api<Question>(`/questions/${q.id}/answer`, 'POST', a),
    onSuccess: async () => { setWriting(false); await client.invalidateQueries({ queryKey: ['questions'] }); onAnswered(); },
  });
  return (
    <div className="stack" style={{ gap: 10 }} role="group" aria-label={q.requirement}>
      <strong>{q.requirement}</strong>
      <p>{q.text} <span className="quote">Asked by {q.askedBy}.</span></p>
      {q.idea && <p className="idea"><b>You could have a project like this:</b> {q.idea}</p>}
      {planned && <p>You said you'll build this. Add it here once it exists.</p>}
      <ErrorNote error={answer.error} />
      {!writing && <div className="actions">
        <button className="primary" disabled={answer.isPending} onClick={() => setWriting(true)}>{planned ? "It's built, add it" : 'I did something like this'}</button>
        {!planned && <button disabled={answer.isPending} onClick={() => answer.mutate({ reply: 'will_build' })}>I'll build it</button>}
        <button disabled={answer.isPending} onClick={() => answer.mutate({ reply: 'no' })}>{planned ? "I won't build it" : "No, I haven't"}</button>
      </div>}
      {writing && <form className="form panel inset" onSubmit={(e) => { e.preventDefault(); answer.mutate({ reply: 'did_it', ...f, technologies: toItems(f.technologies) }); }}>
        <p>Describe your own project, not the example. You check the write-up before anyone can use it.</p>
        <div className="pair">
          <Field label="Project name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Your role"><input required value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
        </div>
        {!planned && <Field label="Type"><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ProjectInput['kind'] })}><option value="client">Client project</option><option value="demo">Demo project</option></select></Field>}
        <Field label="What was it?"><textarea required minLength={20} rows={3} value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} /></Field>
        <Field label="What did you do?" hint="One thing per line"><textarea required minLength={20} rows={4} value={f.did} onChange={(e) => setF({ ...f, did: e.target.value })} /></Field>
        <Field label="What did you use?" hint="Separated by commas"><input required value={f.technologies} onChange={(e) => setF({ ...f, technologies: e.target.value })} /></Field>
        <div className="actions"><button className="primary" disabled={answer.isPending}>{answer.isPending ? 'Writing it up, this can take a minute' : 'Write it up'}</button><button type="button" onClick={() => setWriting(false)}>Cancel</button></div>
      </form>}
    </div>
  );
}
