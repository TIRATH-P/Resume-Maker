import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { DeveloperSummary, Role, User } from '@resume/shared';
import { api } from './api.ts';
import { ErrorNote, Field } from './ui.tsx';

const ROLE: Record<Role, string> = { admin: 'Admin', bde: 'BDE', developer: 'Developer' };
const blank = { name: '', email: '', password: '', role: 'bde' as Role, developerId: '' };

export function Accounts() {
  const client = useQueryClient();
  const [f, setF] = useState(blank);
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/users') });
  const devs = useQuery({ queryKey: ['developers', ''], queryFn: () => api<DeveloperSummary[]>('/developers') });
  const add = useMutation({
    mutationFn: () => api<User>('/users', 'POST', { ...f, developerId: f.role === 'developer' ? f.developerId : null }),
    onSuccess: () => {
      setF(blank);
      return client.invalidateQueries({ queryKey: ['users'] });
    },
  });
  return (
    <main className="page">
      <h1>Accounts</h1>
      <ErrorNote error={users.error} />
      <ul className="rows">{users.data?.map((u) => <li key={u.id}><div><strong>{u.name}</strong><span>{u.email}</span></div><span>{ROLE[u.role]}</span></li>)}</ul>
      <form className="form panel" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
        <h2>Add an account</h2>
        <div className="pair">
          <Field label="Name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email"><input type="email" required autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        </div>
        <div className="pair">
          <Field label="First password (at least 12 characters)"><input type="password" required minLength={12} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
          <Field label="Role"><select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{Object.entries(ROLE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </div>
        {f.role === 'developer' && <Field label="Developer profile"><select required value={f.developerId} onChange={(e) => setF({ ...f, developerId: e.target.value })}>
          <option value="">Choose a profile</option>{devs.data?.map((d) => <option key={d.id} value={d.id}>{d.name}, {d.title}</option>)}
        </select></Field>}
        <ErrorNote error={add.error} />
        <div className="actions"><button className="primary" disabled={add.isPending}>Add account</button></div>
      </form>
    </main>
  );
}
