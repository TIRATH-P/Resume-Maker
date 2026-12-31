import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { ClientRequest, Evidence, Match, Resume } from '@resume/shared';
import { api } from './api.ts';
import { AvailabilityTag } from './Availability.tsx';
import { showDate } from './Requests.tsx';
import { ErrorNote, Icon, Page, Waiting } from './ui.tsx';

export const explain = (e: Evidence) =>
  ({ confirmed: e.projects.join(', '), unconfirmed: `${e.projects.join(', ')} (not confirmed yet)`, listed: 'Listed as a skill, no project', none: 'No project' })[e.level];

export function Matches() {
  const { id = '' } = useParams();
  const go = useNavigate();
  const [benchOnly, setBenchOnly] = useState(false);
  const request = useQuery({ queryKey: ['request', id], queryFn: () => api<ClientRequest>(`/requests/${id}`) });
  const matches = useQuery({ queryKey: ['matches', id], queryFn: () => api<Match[]>(`/requests/${id}/matches`) });
  const build = useMutation({
    mutationFn: (developerId: string) => api<Resume>('/resumes', 'POST', { developerId, requestId: id }),
    onSuccess: (r) => go(`/resumes/${r.id}`),
  });
  const error = request.error ?? matches.error;
  if (error || !request.data || !matches.data) return <Waiting error={error} />;
  const { client, role, minYears, dueDate, requirements } = request.data;
  const shown = matches.data.filter((m) => !benchOnly || m.developer.availability === 'bench');
  // Ranked best first, so the first one and its equals make the headline.
  const best = shown[0];
  const equal = shown.filter((m) => m.mustCovered === best?.mustCovered).length;
  const title = !best || !best.mustTotal ? `Matches for ${client}` : best.mustCovered === 0 ? 'Nobody shows a must-have yet'
    : `${equal === 1 ? `${best.developer.name} shows` : `${equal} developers show`} ${best.mustCovered} of ${best.mustTotal} must-haves`;
  return (
    <Page title={title} here={client} trail={[['Requests', '/requests']]} actions={<Link className="button" to={`/requests/${id}`}>Edit request</Link>}
      about={[`${role || 'Request'} for ${client}`, minYears !== null && `${minYears}+ years`, dueDate && `send by ${showDate(dueDate)}`].filter(Boolean).join(', ')}>
      <div className="line">
        <div className="key"><span><span className="bar"><i className="confirmed" /></span>Shown by a confirmed project</span><span><span className="bar"><i className="unconfirmed" /></span>Waiting for the developer</span><span><span className="bar"><i /></span>Not shown</span></div>
        <label className="check"><input type="checkbox" checked={benchOnly} onChange={(e) => setBenchOnly(e.target.checked)} />Only developers on the bench</label>
      </div>
      <ErrorNote error={build.error} />
      {matches.data.length === 0 && <p>There are no developers in the knowledge base yet.</p>}
      {matches.data.length > 0 && shown.length === 0 && <p>Nobody here is marked as on the bench.</p>}
      <div className="stack">{shown.map((m, i) => {
        const waiting = m.evidence.filter((e) => e.level === 'unconfirmed').length;
        return (
          <details className="match panel" key={m.developer.id} open={i === 0}>
            <summary><span className="name"><strong>{m.developer.name}</strong><span>{[m.developer.title, m.developer.experience].filter(Boolean).join(', ')}</span></span><AvailabilityTag value={m.developer.availability} />
              <span className="bar" aria-hidden="true">{requirements.map((r, j) => r.priority === 'must' && <i key={r.id} className={m.evidence[j]!.level} title={r.text} />)}</span>
              <span className="score"><b>{m.mustCovered} of {m.mustTotal}</b>must-haves</span><Icon name="next" size={18} /></summary>
            <div className="inside">
              <dl className="proof">{requirements.map((r, j) => {
                const e = m.evidence[j]!;
                return <div key={r.id}><span className={`mark ${e.level}`} aria-hidden="true">{e.level === 'confirmed' && <Icon name="check" size={12} weight={4} />}</span><dt>{r.text}{r.priority === 'nice' && ' (nice to have)'}</dt><dd className={e.level}>{explain(e)}</dd></div>;
              })}</dl>
              {waiting > 0 && <p className="unconfirmed">{waiting} more would count once {m.developer.name} confirms the projects.</p>}
              <div className="actions"><button className="primary" disabled={build.isPending} onClick={() => build.mutate(m.developer.id)}>Build {m.developer.name}'s resume</button><Link className="button" to={`/developers/${m.developer.id}`}>Open profile</Link></div>
            </div>
          </details>
        );
      })}</div>
    </Page>
  );
}
