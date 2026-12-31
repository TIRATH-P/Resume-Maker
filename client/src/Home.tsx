import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { DeveloperSummary, RequestSummary } from '@resume/shared';
import { api } from './api.ts';
import { RequestRow, daysLeft } from './Requests.tsx';
import { ErrorNote, Icon, Page } from './ui.tsx';

/** What needs attention: requests by send-by date, who is free, and who still has projects to confirm. */
export function Home() {
  const requests = useQuery({ queryKey: ['requests'], queryFn: () => api<RequestSummary[]>('/requests') });
  const developers = useQuery({ queryKey: ['developers', ''], queryFn: () => api<DeveloperSummary[]>('/developers?q=') });
  // Monday to Sunday, so on a Sunday nothing after today is "this week".
  const toSunday = (7 - new Date().getDay()) % 7;
  const open = (requests.data ?? []).filter((r) => !r.resumeMade).sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9'));
  const left = (r: RequestSummary) => daysLeft(r.dueDate) ?? Infinity;
  const late = open.filter((r) => left(r) < 0);
  const week = open.filter((r) => left(r) >= 0 && left(r) <= toSunday);
  const groups: [string, RequestSummary[]][] = [['Late', late], ['This week', week], ['Later', open.filter((r) => left(r) > toSunday)]];
  const due = late.length + week.length;
  const bench = developers.data?.filter((d) => d.availability === 'bench') ?? [];
  const waiting = developers.data?.filter((d) => d.confirmedCount < d.projectCount) ?? [];
  const title = !requests.data ? 'Home' : due === 0 ? 'Nothing to send this week' : `${due} ${due === 1 ? 'request' : 'requests'} to send this week`;
  return (
    <Page title={title} about={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      actions={<><Link className="button" to="/developers/upload"><Icon name="upload" />Upload resumes</Link><Link className="button primary" to="/requests/new"><Icon name="plus" />New request</Link></>}>
      <ErrorNote error={requests.error ?? developers.error} />
      <div className="columns">
        <div className="panel due">
          {requests.data && open.length === 0 && <p className="pad">{requests.data.length ? 'Every request has a resume. ' : 'No requests yet. Add the job description a client sent you. '}<Link to="/requests">See all requests</Link></p>}
          {!requests.data && !requests.error && <p className="pad" role="status">Loading</p>}
          {groups.flatMap(([name, rows]) => (rows.length ? [<h2 key={name}>{name}</h2>, <ul className="list" key={`${name}-list`}>{rows.map((r) => <RequestRow key={r.id} request={r} />)}</ul>] : []))}
        </div>
        <div className="stack" style={{ gap: 28 }}>
          <section className="panel pad"><div className="line"><h2>On the bench</h2><Link to="/developers">All developers</Link></div>
            {developers.data && bench.length === 0 && <p className="sub">Nobody is marked as on the bench.</p>}
            {bench.length > 0 && <People rows={bench.map((d) => [d, [d.title, d.experience].filter(Boolean).join(', ')])} />}</section>
          {waiting.length > 0 && <section className="panel pad"><h2>Projects waiting to be confirmed</h2><p>These can't go on a resume until the developer confirms them.</p>
            <People rows={waiting.map((d) => [d, `${d.projectCount - d.confirmedCount} of ${d.projectCount} projects`])} /></section>}
        </div>
      </div>
    </Page>
  );
}

/** Five at most, so a long list does not push the page down. */
const People = ({ rows }: { rows: [DeveloperSummary, string][] }) => (
  <ul className="people">
    {rows.slice(0, 5).map(([d, text]) => <li key={d.id} className="name"><strong><Link to={`/developers/${d.id}`}>{d.name}</Link></strong><span>{text}</span></li>)}
    {rows.length > 5 && <li><Link to="/developers">{rows.length - 5} more</Link></li>}
  </ul>
);
