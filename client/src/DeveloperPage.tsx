import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { findIssues } from '@resume/shared';
import type { DeveloperDetail, Project, ProjectStatus, Resume, User } from '@resume/shared';
import { api } from './api.ts';
import { ProfileForm } from './ProfileForm.tsx';
import { ProjectForm } from './ProjectForm.tsx';
import { Questions } from './Questions.tsx';
import { ErrorNote } from './ui.tsx';

const STATUS: Record<ProjectStatus, string> = { draft: 'Draft', needs_check: 'Needs a check', confirmed: 'Confirmed' };

export function DeveloperPage({ user }: { user: User }) {
  const { id = '' } = useParams();
  const client = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const detail = useQuery({ queryKey: ['developer', id], queryFn: () => api<DeveloperDetail>(`/developers/${id}`) });
  const go = useNavigate();
  const build = useMutation({
    mutationFn: () => api<Resume>('/resumes', 'POST', { developerId: id, requestId: null }),
    onSuccess: (r) => go(`/resumes/${r.id}`),
  });
  const refresh = async () => {
    setEditing(null);
    await Promise.all([client.invalidateQueries({ queryKey: ['developer', id] }), client.invalidateQueries({ queryKey: ['developers'] }), client.invalidateQueries({ queryKey: ['matches'] })]);
  };
  if (detail.isPending) return <main className="page"><p>Loading</p></main>;
  if (!detail.data) return <main className="page"><ErrorNote error={detail.error} /></main>;
  const { developer, projects } = detail.data;
  const issues = findIssues(developer, projects);
  const mine = user.developerId === developer.id;
  const waiting = projects.filter((p) => p.status !== 'confirmed').length;

  if (editing === 'profile') {
    return (
      <main className="page"><h1>Edit {developer.name}</h1>
        <ProfileForm
          initial={developer}
          save={(input) => api(`/developers/${id}`, 'PUT', { ...input, revision: developer.revision })}
          onSaved={refresh}
          onCancel={() => setEditing(null)}
        /></main>
    );
  }
  return (
    <main className="page">
      {user.role !== 'developer' && <Link to="/developers">Back to developers</Link>}
      <div className="heading">
        <div><h1>{developer.name}</h1><p>{[developer.title, developer.experience, developer.education].filter(Boolean).join(', ')}</p></div>
        <div className="actions">
          {user.role !== 'developer' && <button className="primary" disabled={build.isPending} onClick={() => build.mutate()}>Build a resume</button>}
          <button onClick={() => setEditing('profile')}>Edit profile</button>
        </div>
      </div>
      <ErrorNote error={build.error} />
      {mine && <Questions developer={developer} projects={projects} onAnswered={refresh} />}
      {issues.length > 0 && (
        <section className="notice"><h2>Check these before the next resume goes out</h2><ul>{issues.map((i) => <li key={i}>{i}</li>)}</ul></section>
      )}
      <section>
        <div className="heading"><h2>Projects</h2><button className="primary" onClick={() => setEditing('new')}>Add a project</button></div>
        <p>{waiting === 0 ? 'Every project is confirmed.' : mine
          ? `${waiting} waiting for you. Open each one and confirm it if it describes your work correctly.`
          : `${waiting} waiting for ${developer.name} to confirm. Only confirmed projects can go on a resume.`}</p>
        {editing === 'new' && <ProjectForm developerId={id} onSaved={refresh} onCancel={() => setEditing(null)} />}
        {projects.map((p) => editing === p.id
          ? <ProjectForm key={p.id} developerId={id} project={p} onSaved={refresh} onCancel={() => setEditing(null)} />
          : <ProjectItem key={p.id} project={p} canConfirm={mine} onEdit={() => setEditing(p.id)} onChanged={refresh} />)}
      </section>
      <section><h2>Synopsis</h2><ul>{developer.synopsis.map((s, i) => <li key={i}>{s}</li>)}</ul></section>
      <section><h2>Skills</h2><dl>{developer.skills.map((s, i) => <div key={i}><dt>{s.group}</dt><dd>{s.items.join(', ')}</dd></div>)}</dl></section>
      <section><h2>AI tools</h2><dl>{developer.aiTools.map((t, i) => <div key={i}><dt>{t.name}{t.level && ` (${t.level})`}</dt><dd>{t.usage}</dd></div>)}</dl></section>
      <section><h2>Certifications</h2><ul>{developer.certifications.map((c, i) => <li key={i}>{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.name}</a> : c.name}</li>)}</ul></section>
    </main>
  );
}

function ProjectItem({ project: p, canConfirm, onEdit, onChanged }: { project: Project; canConfirm: boolean; onEdit: () => void; onChanged: () => void }) {
  const confirm = useMutation({
    mutationFn: () => api<Project>(`/projects/${p.id}/confirm`, 'POST', { revision: p.revision }),
    onSuccess: onChanged,
  });
  return (
    <details className="project">
      <summary><strong>{p.name}{p.kind === 'demo' && ' (demo project)'}</strong><span className={p.status}>{STATUS[p.status]}</span></summary>
      <p><b>Role:</b> {p.role}</p>
      <p>{p.description}</p>
      {p.responsibilities.length > 0 && <ul>{p.responsibilities.map((r, i) => <li key={i}>{r}</li>)}</ul>}
      <p><b>Technologies:</b> {p.technologies.join(', ')}</p>
      <ErrorNote error={confirm.error} />
      <div className="actions">
        {canConfirm && p.status !== 'confirmed' && <button className="primary" disabled={confirm.isPending} onClick={() => confirm.mutate()}>Confirm this is my work</button>}
        <button onClick={onEdit}>Edit project</button>
      </div>
    </details>
  );
}
