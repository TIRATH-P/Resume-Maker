import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import type { User } from '@resume/shared';
import { ApiError, api } from './api.ts';
import { Accounts } from './Accounts.tsx';
import { Builder } from './Builder.tsx';
import { DeveloperPage } from './DeveloperPage.tsx';
import { DeveloperList, NewDeveloper } from './Developers.tsx';
import { Home } from './Home.tsx';
import { ImportDeveloper } from './Import.tsx';
import { Matches } from './Matches.tsx';
import { RequestList, RequestPage } from './Requests.tsx';
import { Brand, Shell } from './Shell.tsx';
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
  if (me.isPending) return <main className="page"><p role="status">Loading</p></main>;
  if (me.isError) return <main className="page"><ErrorNote error={me.error} /></main>;
  const user = me.data;
  if (!user) return <Login />;
  const home = user.role === 'developer' ? `/developers/${user.developerId}` : '/home';
  return (
    <Shell user={user} home={home} onSignOut={() => signOut.mutate()}>
      <Routes>
        {user.role !== 'developer' && (
          <>
            <Route path="/home" element={<Home />} />
            <Route path="/requests" element={<RequestList />} />
            <Route path="/requests/new" element={<RequestPage />} />
            <Route path="/requests/:id" element={<RequestPage />} />
            <Route path="/requests/:id/matches" element={<Matches />} />
            <Route path="/resumes/:id" element={<Builder />} />
            <Route path="/developers" element={<DeveloperList user={user} />} />
            <Route path="/developers/upload" element={<ImportDeveloper />} />
            <Route path="/developers/:id/upload" element={<ImportDeveloper />} />
            <Route path="/developers/new" element={<NewDeveloper />} />
          </>
        )}
        <Route path="/developers/:id" element={<DeveloperPage user={user} />} />
        {user.role === 'admin' && <Route path="/accounts" element={<Accounts />} />}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </Shell>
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
        <h1 className="brand"><Brand /></h1>
        <Field label="Email"><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorNote error={login.error} />
        <button className="primary" disabled={login.isPending}>Sign in</button>
      </form>
    </main>
  );
}
