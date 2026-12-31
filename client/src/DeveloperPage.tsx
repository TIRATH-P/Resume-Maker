import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { findIssues } from '@resume/shared';
import type { DeveloperDetail, Project, Resume, User } from '@resume/shared';
import { api } from './api.ts';
import { AvailabilitySwitch, AvailabilityTag } from './Availability.tsx';
import { Documents, documentsQuery } from './Import.tsx';
import { ProfileForm } from './ProfileForm.tsx';
import { ProjectForm } from './ProjectForm.tsx';
import { Questions } from './Questions.tsx';
import { ErrorNote, Icon, Page, Tabs, Waiting } from './ui.tsx';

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
  const staff = user.role !== 'developer';
  const documents = useQuery({ ...documentsQuery(id), enabled: staff });
  if (!detail.data) return <Waiting error={detail.error} />;
  const { developer, projects } = detail.data;
  const issues = findIssues(developer, projects);
  const mine = user.developerId === developer.id;
  const waiting = projects.filter((p) => p.status !== 'confirmed').length;
  const base: [string, string][] = staff ? [['Knowledge base', '/developers']] : [];

  if (editing === 'profile') {
    return (
      <Page title={`Edit ${developer.name}`} trail={staff ? base : undefined}>
        <ProfileForm
          initial={developer}
          save={(input) => api(`/developers/${id}`, 'PUT', { ...input, revision: developer.revision })}
          onSaved={refresh}
          onCancel={() => setEditing(null)}
        /></Page>
    );
  }
  const projectList = (
    <>
      <div className="line"><p className="sub">{projects.length === 0 ? 'No projects yet.' : waiting === 0 ? 'Every project is confirmed.' : mine
        ? `${waiting} waiting for you. Open each one and confirm it if it describes your work correctly.`
        : `${waiting} waiting for ${developer.name} to confirm. Only confirmed projects can go on a resume.`}</p><button onClick={() => setEditing('new')}><Icon name="plus" />Add a project</button></div>
      {editing === 'new' && <ProjectForm developerId={id} onSaved={refresh} onCancel={() => setEditing(null)} />}
      {projects.length > 0 && <div className="panel list">{projects.map((p) => <div className="flat" key={p.id}>{editing === p.id
        ? <ProjectForm developerId={id} project={p} onSaved={refresh} onCancel={() => setEditing(null)} />
        : <ProjectItem project={p} name={mine ? 'you' : developer.name} canConfirm={mine} onEdit={() => setEditing(p.id)} onChanged={refresh} />}</div>)}</div>}
    </>
  );
  const facts = (title: string, rows: [string, string][]) => rows.length > 0 && <section className="panel pad"><h2>{title}</h2><dl className="facts">{rows.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
  const profile = (
    <div className="halves">
      <div className="stack" style={{ gap: 28 }}>
        {facts('Skills', developer.skills.map((s) => [s.group, s.items.join(', ')]))}
        {facts('AI tools', developer.aiTools.map((t) => [t.level ? `${t.name} (${t.level})` : t.name, t.usage]))}
        {developer.certifications.length > 0 && <section className="panel pad"><h2>Certifications</h2><ul>{developer.certifications.map((c, i) => <li key={i}>{c.url ? <a href={c.url} target="_blank" rel="noreferrer">{c.name}</a> : c.name}</li>)}</ul></section>}
        {!developer.skills.length && !developer.aiTools.length && !developer.certifications.length && <p className="sub">No skills yet. Choose Edit profile to add them.</p>}
      </div>
      <section className="panel pad"><h2>Summary</h2>{developer.synopsis.length ? <ul>{developer.synopsis.map((s, i) => <li key={i}>{s}</li>)}</ul> : <p className="sub">No summary yet.</p>}</section>
    </div>
  );
  return (
    <Page title={developer.name} trail={staff ? base : undefined} about={[developer.title, developer.experience, developer.education].filter(Boolean).join(', ')}
      actions={<>
        <button onClick={() => setEditing('profile')}>Edit profile</button>
        {staff && <Link className="button" to={`/developers/${id}/upload`}><Icon name="upload" />Add from a document</Link>}
        {staff && <button className="primary" disabled={build.isPending} onClick={() => build.mutate()}>Build a resume</button>}
      </>}>
      <div>{user.role === 'admin' ? <AvailabilitySwitch id={id} name={developer.name} value={developer.availability} /> : <AvailabilityTag value={developer.availability} />}</div>
      <ErrorNote error={build.error} />
      {mine && <Questions developer={developer} projects={projects} onAnswered={refresh} />}
      {issues.length > 0 && (
        <section className="notice"><h2>Check before the next resume goes out</h2><ul>{issues.map((i) => <li key={i}>{i}</li>)}</ul></section>
      )}
      <Tabs label="Profile" tabs={[
        { id: 'projects', label: 'Projects', count: projects.length, panel: projectList },
        { id: 'skills', label: 'Skills and summary', panel: profile },
        ...(staff ? [{ id: 'documents', label: 'Documents', count: documents.data?.length, panel: <Documents list={documents.data} error={documents.error} /> }] : []),
      ]} />
    </Page>
  );
}

function ProjectItem({ project: p, name, canConfirm, onEdit, onChanged }: { project: Project; name: string; canConfirm: boolean; onEdit: () => void; onChanged: () => void }) {
  const confirm = useMutation({
    mutationFn: () => api<Project>(`/projects/${p.id}/confirm`, 'POST', { revision: p.revision }),
    onSuccess: onChanged,
  });
  return (
    <details className="project">
      <summary><span className="name"><strong>{p.name}{p.kind === 'demo' && ' (demo project)'}</strong><span>{p.technologies.join(', ')}</span></span>
        {p.status === 'confirmed' ? <span className="confirmed-mark"><Icon name="check" size={18} weight={2.4} />Confirmed</span> : <span className="tag wait">Waiting for {name}</span>}<Icon name="next" size={18} /></summary>
      <div className="inside">
      <p><b>Role:</b> {p.role}</p>
      {p.description && <p>{p.description}</p>}
      {p.responsibilities.length > 0 && <ul>{p.responsibilities.map((r, i) => <li key={i}>{r}</li>)}</ul>}
      <ErrorNote error={confirm.error} />
      <div className="actions">
        {canConfirm && p.status !== 'confirmed' && <button className="primary" disabled={confirm.isPending} onClick={() => confirm.mutate()}>Confirm this is my work</button>}
        <button onClick={onEdit}>Edit project</button>
      </div>
      </div>
    </details>
  );
}
