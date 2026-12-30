import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import type { ClientRequest, Evidence, Match, Resume } from '@resume/shared';
import { api } from './api.ts';
import { ErrorNote } from './ui.tsx';

export const explain = (e: Evidence) =>
  ({ confirmed: e.projects.join(', '), unconfirmed: `${e.projects.join(', ')} (not confirmed yet)`, listed: 'Listed as a skill, no project', none: 'No project' })[e.level];

export function Matches() {
  const { id = '' } = useParams();
  const go = useNavigate();
  const request = useQuery({ queryKey: ['request', id], queryFn: () => api<ClientRequest>(`/requests/${id}`) });
  const matches = useQuery({ queryKey: ['matches', id], queryFn: () => api<Match[]>(`/requests/${id}/matches`) });
  const build = useMutation({
    mutationFn: (developerId: string) => api<Resume>('/resumes', 'POST', { developerId, requestId: id }),
    onSuccess: (r) => go(`/resumes/${r.id}`),
  });
  const error = request.error ?? matches.error;
  if (error) return <main className="page"><ErrorNote error={error} /></main>;
  if (!request.data || !matches.data) return <main className="page"><p>Loading</p></main>;
  const { client, role, minYears, requirements } = request.data;
  return (
    <main className="page">
      <div className="heading">
        <div><h1>Matches for {client}</h1><p>{[role, minYears !== null && `${minYears}+ years asked for`].filter(Boolean).join(', ')}</p></div>
        <Link className="button" to={`/requests/${id}`}>Edit request</Link>
      </div>
      <p>A requirement counts only when a project the developer confirmed shows it.</p>
      <ErrorNote error={build.error} />
      {matches.data.length === 0 && <p>There are no developers in the library yet.</p>}
      {matches.data.map((m, i) => {
        const waiting = m.evidence.filter((e) => e.level === 'unconfirmed').length;
        return (
          <details className="match" key={m.developer.id} open={i === 0}>
            <summary><span><strong>{m.developer.name}</strong><small>{[m.developer.title, m.developer.experience].filter(Boolean).join(', ')}</small></span>
              <span className="score">{m.mustCovered} of {m.mustTotal}<small>must-haves</small></span></summary>
            {waiting > 0 && <p className="notice">{waiting} more would count once {m.developer.name} confirms the projects.</p>}
            <dl>{requirements.map((r, j) => {
              const e = m.evidence[j]!;
              return <div key={r.id}><dt>{r.text}{r.priority === 'nice' && ' (nice to have)'}</dt><dd className={e.level}>{explain(e)}</dd></div>;
            })}</dl>
            <div className="actions"><button className="primary" disabled={build.isPending} onClick={() => build.mutate(m.developer.id)}>Build {m.developer.name}'s resume</button><Link className="button" to={`/developers/${m.developer.id}`}>Open profile</Link></div>
          </details>
        );
      })}
    </main>
  );
}
