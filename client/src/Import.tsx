import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { mergeProfile } from '@resume/shared';
import type { Developer, DeveloperDetail, DeveloperDocument, DeveloperInput, DeveloperSummary, ImportInput, ReadProfile } from '@resume/shared';
import { api, sendFile } from './api.ts';
import { ProfileForm } from './ProfileForm.tsx';
import { ErrorNote, Field, Icon, Page, Waiting } from './ui.tsx';

const blank: DeveloperInput = { name: '', title: '', experience: '', education: '', synopsis: [], certifications: [], skills: [], aiTools: [] };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Reads a developer's document, lets a person check it, then saves it. Several files are handled one after another. With an id it adds to that developer. */
export function ImportDeveloper() {
  const { id } = useParams();
  const old = useQuery({ queryKey: ['developer', id], queryFn: () => api<DeveloperDetail>(`/developers/${id}`), enabled: Boolean(id) });
  if (id && !old.data) return <Waiting error={old.error} />;
  return <Import key={id ?? 'new'} old={old.data} />;
}

function Import({ old }: { old?: DeveloperDetail }) {
  const go = useNavigate();
  const client = useQueryClient();
  const picker = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [found, setFound] = useState<ReadProfile | null>(null);
  const [skip, setSkip] = useState<number[]>([]);
  const [queue, setQueue] = useState<File[]>([]);
  const [added, setAdded] = useState<Developer[]>([]);
  const back = old ? `/developers/${old.developer.id}` : '/developers';

  const open = useMutation({
    mutationFn: (file: File) => sendFile<{ text: string }>('/requests/read-file', file),
    // The old text must not stay under the next file's name.
    onMutate: (file) => { setText(''); setFileName(file.name.slice(0, 200)); },
    onSuccess: (r) => setText(r.text),
  });
  const next = (files: File[]) => {
    setFound(null);
    read.reset();
    setQueue(files.slice(1));
    if (files[0]) open.mutate(files[0]);
  };
  const show = (r: ReadProfile) => {
    setFound(r);
    // Projects the developer already has are left alone.
    setSkip(r.projects.flatMap((p, i) => (old?.projects.some((x) => same(x.name, p.name)) ? [i] : [])));
  };
  const read = useMutation({ mutationFn: () => api<ReadProfile>('/library/read', 'POST', { text }), onSuccess: show });
  const save = async (profile: DeveloperInput) => {
    const input: ImportInput = { fileName: fileName || 'Pasted text', text, profile, projects: found!.projects.filter((_, i) => !skip.includes(i)) };
    return old
      ? api<Developer>(`/developers/${old.developer.id}/import`, 'POST', { ...input, revision: old.developer.revision })
      : api<Developer>('/library/import', 'POST', input);
  };
  const sameName = useQuery({
    queryKey: ['developers', found?.profile.name], enabled: !old && Boolean(found?.profile.name),
    queryFn: () => api<DeveloperSummary[]>(`/developers?q=${encodeURIComponent(found!.profile.name)}`),
  });
  const twin = sameName.data?.find((d) => same(d.name, found?.profile.name ?? ''));
  const saved = (d: Developer) => {
    for (const key of ['developer', 'developers', 'documents', 'matches']) void client.invalidateQueries({ queryKey: [key] });
    if (old || !queue.length) return go(old || !added.length ? `/developers/${d.id}` : '/developers');
    setAdded([...added, d]);
    next(queue);
  };
  const busy = open.isPending || read.isPending;

  const trail: [string, string][] = [['Knowledge base', '/developers'], ...(old ? [[old.developer.name, back] as [string, string]] : [])];
  const steps = (now: string) => <ol className="steps" aria-label="Steps">{['Upload', 'Check', 'Save'].map((s) => <li key={s} aria-current={s === now ? 'step' : undefined}>{s}</li>)}</ol>;

  if (found) {
    const differs = old && found.profile.name && !same(found.profile.name, old.developer.name);
    return (
      <Page title="Check the details" trail={trail} about={`From ${fileName || 'pasted text'}. Nothing is saved until you choose Save profile.`} actions={<button onClick={() => setFound(null)}>Back to the document</button>}>
        {steps('Check')}
        {twin && <p className="notice"><Link to={`/developers/${twin.id}/upload`}>{twin.name} is already in the knowledge base</Link>. Add this document there instead, unless this is a different person.</p>}
        {queue.length > 0 && <p>{queue.length === 1 ? '1 more file opens' : `${queue.length} more files open`} after you save this one.</p>}
        {differs && <p className="error" role="alert">This document names {found.profile.name}, but you are adding it to {old.developer.name}.</p>}
        {found.dropped.length > 0 && <section className="notice"><h2>Not used</h2><p>These were incomplete or not found in the document:</p><ul>{found.dropped.map((d) => <li key={d}>{d}</li>)}</ul></section>}
        <section><h2>Projects found</h2>
          <p>{found.projects.length ? 'The developer still has to confirm each project before it can go on a resume.' : 'None. You can add projects on the profile later.'}</p>
          {found.projects.length > 0 && <div className="panel list">{found.projects.map((p, i) => {
            const exists = old?.projects.some((x) => same(x.name, p.name)) ?? false;
            return <div key={i}>
              <label className="pick"><input type="checkbox" disabled={exists} checked={!skip.includes(i)} onChange={(e) => setSkip(e.target.checked ? skip.filter((x) => x !== i) : [...skip, i])} /><span>{p.name}{exists && ' (already on the profile)'}</span></label>
              <details className="more under"><summary>Read</summary><p><b>Role:</b> {p.role}</p>{p.description && <p>{p.description}</p>}<ul>{p.responsibilities.map((r, n) => <li key={n}>{r}</li>)}</ul><p><b>Technologies:</b> {p.technologies.join(', ')}</p></details>
            </div>;
          })}</div>}
        </section>
        <section><h2>Profile</h2><ProfileForm initial={old ? mergeProfile(old.developer, found.profile) : found.profile} save={save} onSaved={saved} onCancel={() => go(back)} /></section>
      </Page>
    );
  }
  return (
    <Page title={old ? `Add a document for ${old.developer.name}` : 'Upload resumes'} trail={trail}
      about={<>Use a resume, a skills sheet or project notes. AI sorts each one into skills, projects and the rest of the profile, and you check it before saving.{!old && ' You can choose several files, one developer in each.'}</>}>
      {steps('Upload')}
      {added.length > 0 && <p role="status">Saved: {added.map((d) => d.name).join(', ')}.</p>}
      <div className="panel pad form">
        <div className="actions">
          <input ref={picker} type="file" hidden multiple={!old} accept=".pdf,.docx" aria-label="Developer document" onChange={(e) => {
            next([...(e.target.files ?? [])]);
            e.target.value = '';
          }} />
          <button className={text ? '' : 'primary'} disabled={busy} onClick={() => picker.current?.click()}><Icon name="upload" />{open.isPending ? 'Opening file' : 'Upload PDF or DOCX'}</button>
        </div>
        <Field label="Document text" hint={fileName ? `From ${fileName}` : 'Or paste it here'}><textarea rows={14} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        {queue.length > 0 && <p>Next: {queue.map((q) => q.name).join(', ')}</p>}
        <ErrorNote error={open.error ?? read.error} />
        <div className="actions">
          <button className={text ? 'primary' : ''} disabled={busy || text.trim().length < 20} onClick={() => read.mutate()}>{read.isPending ? 'Reading, this can take a minute or two' : 'Read with AI'}</button>
          {queue.length > 0 && <button disabled={busy} onClick={() => next(queue)}>Skip this file</button>}
          {read.error && <button disabled={busy} onClick={() => show({ profile: blank, projects: [], dropped: [] })}>Fill it in by hand</button>}
        </div>
        <p className="fine">This sends the text to Google's free AI tier, and Google may use it to improve its products.</p>
      </div>
    </Page>
  );
}

export const documentsQuery = (developerId: string) => ({ queryKey: ['documents', developerId], queryFn: () => api<DeveloperDocument[]>(`/developers/${developerId}/documents`) });

export function Documents({ list, error }: { list?: DeveloperDocument[]; error: Error | null }) {
  if (error) return <ErrorNote error={error} />;
  if (!list?.length) return <p className="sub">{list ? 'No documents yet. Choose Add from a document to upload one.' : 'Loading'}</p>;
  return (
    <div className="panel list">
      {list.map((d) => <div key={d.id}><div className="name"><strong>{d.fileName}</strong><span>{new Date(d.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} by {d.uploadedBy}</span></div>
        <details className="more"><summary>Read</summary><p className="document">{d.text}</p></details></div>)}
    </div>
  );
}
