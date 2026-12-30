import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import type { User } from '@resume/shared';
import { ApiError, api } from './api.ts';
import { Accounts } from './Accounts.tsx';
import { Builder } from './Builder.tsx';
import { DeveloperPage } from './DeveloperPage.tsx';
import { DeveloperList, NewDeveloper } from './Developers.tsx';
import { Matches } from './Matches.tsx';
import { RequestList, RequestPage } from './Requests.tsx';
import { ErrorNote, Field } from './ui.tsx';

export function App() {
  const client = useQueryClient();
  const me = useQuery({
    queryKey: ['me'],
    queryFn: () => api<User>('/auth/me').catch((e) => {
      if (e instanceof ApiError && e.status === 401) return null;
      throw e;
    }),
  });
  const signOut = useMutation({
    mutationFn: () => api<void>('/auth/logout', 'POST'),
    onSuccess: () => {
      client.clear();
      client.setQueryData(['me'], null);
    },
  });
  if (me.isPending) return <p className="page">Loading</p>;
  if (me.isError) return <main className="page"><ErrorNote error={me.error} /></main>;
  const user = me.data;
  if (!user) return <Login />;
  const home = user.role === 'developer' ? `/developers/${user.developerId}` : '/requests';
  return (
    <>
      <header className="top">
        <strong>Resume maker</strong>
        <nav aria-label="Main">
          <NavLink to={home}>{user.role === 'developer' ? 'My profile' : 'Requests'}</NavLink>
          {user.role !== 'developer' && <NavLink to="/developers">Developers</NavLink>}
          {user.role === 'admin' && <NavLink to="/accounts">Accounts</NavLink>}
        </nav>
        <span>{user.name}</span>
        <button className="link light" onClick={() => signOut.mutate()}>Sign out</button>
      </header>
      <Routes>
        {user.role !== 'developer' && (
          <>
            <Route path="/requests" element={<RequestList />} />
            <Route path="/requests/new" element={<RequestPage />} />
            <Route path="/requests/:id" element={<RequestPage />} />
            <Route path="/requests/:id/matches" element={<Matches />} />
            <Route path="/resumes/:id" element={<Builder />} />
            <Route path="/developers" element={<DeveloperList />} />
            <Route path="/developers/new" element={<NewDeveloper />} />
          </>
        )}
        <Route path="/developers/:id" element={<DeveloperPage user={user} />} />
        {user.role === 'admin' && <Route path="/accounts" element={<Accounts />} />}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </>
  );
}

function Login() {
  const client = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({
    mutationFn: () => api<User>('/auth/login', 'POST', { email, password }),
    onSuccess: (user) => client.setQueryData(['me'], user),
  });
  return (
    <main className="login">
      <form onSubmit={(e) => { e.preventDefault(); login.mutate(); }}>
        <h1>Resume maker</h1>
        <Field label="Email"><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorNote error={login.error} />
        <button className="primary" disabled={login.isPending}>Sign in</button>
      </form>
    </main>
  );
}
