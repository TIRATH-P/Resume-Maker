import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router';
import type { DeveloperInput, DeveloperSummary, User } from '@resume/shared';
import { api } from './api.ts';
import { AvailabilitySwitch, AvailabilityTag } from './Availability.tsx';
import { ProfileForm } from './ProfileForm.tsx';
import { ErrorNote, Field, Icon, Page } from './ui.tsx';

export function DeveloperList({ user }: { user: User }) {
  const [benchOnly, setBenchOnly] = useState(false);
  const [text, setText] = useState('');
  const q = useDeferredValue(text.trim());
  const list = useQuery({
    queryKey: ['developers', q],
    queryFn: () => api<DeveloperSummary[]>(`/developers?q=${encodeURIComponent(q)}`),
    placeholderData: keepPreviousData,
  });
  const shown = list.data?.filter((d) => !benchOnly || d.availability === 'bench');
  const free = list.data?.filter((d) => d.availability === 'bench').length;
  return (
    <Page title="Knowledge base" about={list.data && !q ? `${list.data.length} ${list.data.length === 1 ? 'developer' : 'developers'}, ${free} on the bench` : 'Developers, their skills and projects'}
      actions={<><Link className="button" to="/developers/new">Add by hand</Link><Link className="button primary" to="/developers/upload"><Icon name="upload" />Upload resumes</Link></>}>
      <div className="tools">
        <Field label="Find a developer or skill"><input type="search" placeholder="Try RAG or PostgreSQL" value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <label className="check"><input type="checkbox" checked={benchOnly} onChange={(e) => setBenchOnly(e.target.checked)} />Only developers on the bench</label>
      </div>
      <ErrorNote error={list.error} />
      {list.data?.length === 0 && <p>{q ? 'No developer matches that. Try another skill.' : 'No developers yet. Add the first one.'}</p>}
      {list.data && list.data.length > 0 && shown?.length === 0 && <p>Nobody here is marked as on the bench.</p>}
      {Boolean(shown?.length) && <div className="panel">
        <div className="person titles" aria-hidden="true"><span>Developer</span><span>Experience</span><span>Projects confirmed</span><span>Availability</span></div>
        <ul className="list">{shown!.map((d) => (
          <li className="person" key={d.id}>
            <div className="name"><strong><Link to={`/developers/${d.id}`}>{d.name}</Link></strong><span>{d.title}</span></div>
            <span>{d.experience}</span>
            <span className="meter"><span>{d.projectCount ? `${d.confirmedCount} of ${d.projectCount} confirmed` : 'No projects'}</span><i aria-hidden="true" style={{ '--part': `${d.projectCount ? (d.confirmedCount / d.projectCount) * 100 : 0}%` } as CSSProperties} /></span>
            {user.role === 'admin' ? <AvailabilitySwitch id={d.id} name={d.name} value={d.availability} /> : <div><AvailabilityTag value={d.availability} /></div>}
          </li>
        ))}</ul>
      </div>}
    </Page>
  );
}

const empty: DeveloperInput = { name: '', title: '', experience: '', education: '', synopsis: [], certifications: [], skills: [], aiTools: [] };

export function NewDeveloper() {
  const go = useNavigate();
  return (
    <Page title="Add developer" trail={[['Knowledge base', '/developers']]}>
      <ProfileForm
        initial={empty}
        save={(input) => api<{ id: string }>('/developers', 'POST', input)}
        onSaved={(d) => go(`/developers/${d.id}`)}
        onCancel={() => go('/developers')}
      />
    </Page>
  );
}
