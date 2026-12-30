import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { DeveloperInput, DeveloperSummary } from '@resume/shared';
import { api } from './api.ts';
import { ProfileForm } from './ProfileForm.tsx';
import { ErrorNote, Field } from './ui.tsx';

export function DeveloperList() {
  const [text, setText] = useState('');
  const q = useDeferredValue(text.trim());
  const list = useQuery({
    queryKey: ['developers', q],
    queryFn: () => api<DeveloperSummary[]>(`/developers?q=${encodeURIComponent(q)}`),
    placeholderData: keepPreviousData,
  });
  return (
    <main className="page">
      <div className="heading"><h1>Developers</h1><Link className="button primary" to="/developers/new">Add developer</Link></div>
      <Field label="Find a developer or skill"><input type="search" placeholder="Try RAG or PostgreSQL" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <ErrorNote error={list.error} />
      {list.data?.length === 0 && <p>{q ? 'No developer matches that. Try another skill.' : 'No developers yet. Add the first one.'}</p>}
      <ul className="rows">
        {list.data?.map((d) => (
          <li key={d.id}>
            <Link to={`/developers/${d.id}`}><strong>{d.name}</strong><span>{d.title}{d.experience && `, ${d.experience}`}</span></Link>
            <span>{d.confirmedCount} of {d.projectCount} projects confirmed</span>
          </li>
        ))}
      </ul>
    </main>
  );
}

const empty: DeveloperInput = { name: '', title: '', experience: '', education: '', synopsis: [], certifications: [], skills: [], aiTools: [] };

export function NewDeveloper() {
  const go = useNavigate();
  return (
    <main className="page">
      <h1>Add developer</h1>
      <ProfileForm
        initial={empty}
        save={(input) => api<{ id: string }>('/developers', 'POST', input)}
        onSaved={(d) => go(`/developers/${d.id}`)}
        onCancel={() => go('/developers')}
      />
    </main>
  );
}
