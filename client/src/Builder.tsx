import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { currentWording, findEvidence, shows } from '@resume/shared';
import type { ClientRequest, Developer, ExportInfo, Project, Question, Resume, ResumeInput } from '@resume/shared';
import { api, download } from './api.ts';
import { Gaps } from './Gaps.tsx';
import { ErrorNote, Field } from './ui.tsx';
import { Wording } from './Wording.tsx';

export interface Detail { resume: Resume; developer: Developer; projects: Project[]; request: ClientRequest | null; questions: Question[]; exports: ExportInfo[] }

export function Builder() {
  const { id = '' } = useParams();
  const client = useQueryClient();
  const key = ['resume', id];
  const detail = useQuery({ queryKey: key, queryFn: () => api<Detail>(`/resumes/${id}`) });
  const resume = detail.data?.resume;
  const preview = useQuery({ queryKey: ['preview', id, resume?.revision], queryFn: () => api<{ html: string }>(`/resumes/${id}/preview`), enabled: Boolean(resume), placeholderData: (old) => old, staleTime: 0 });
  const [title, setTitle] = useState('');
  useEffect(() => { if (resume) setTitle(resume.title); }, [resume?.title]);

  const save = useMutation({
    mutationFn: (part: Partial<ResumeInput>) => {
      const { title, synopsis, projectIds, revision } = resume!;
      return api<Resume>(`/resumes/${id}`, 'PUT', { title, synopsis, projectIds, ...part, revision });
    },
    onSuccess: (saved) => client.setQueryData<Detail>(key, (d) => d && { ...d, resume: saved }),
    onError: () => client.invalidateQueries({ queryKey: key }),
  });
  const tailor = useMutation({
    mutationFn: () => api<Resume>(`/resumes/${id}/tailor`, 'POST', { revision: resume!.revision }),
    onSuccess: (saved) => client.setQueryData<Detail>(key, (d) => d && { ...d, resume: saved }),
  });
  const make = useMutation({
    mutationFn: async (format: 'pdf' | 'docx') => {
      const made = await api<ExportInfo>(`/resumes/${id}/export`, 'POST', { format, revision: resume!.revision });
      await client.invalidateQueries({ queryKey: key });
      await download(`/exports/${made.id}/file`, made.fileName);
    },
  });
  const again = useMutation({ mutationFn: (e: ExportInfo) => download(`/exports/${e.id}/file`, e.fileName) });

  if (!detail.data || !resume) return <main className="page">{detail.error ? <ErrorNote error={detail.error} /> : <p>Loading</p>}</main>;
  const { developer, projects, request, questions, exports } = detail.data;
  const requirements = request?.requirements ?? [];
  const chosen = resume.projectIds.map((p) => projects.find((x) => x.id === p)).filter((p) => p !== undefined);
  const others = projects.filter((p) => !resume.projectIds.includes(p.id));
  const gaps = requirements.map((r) => ({ r, e: findEvidence(r, developer, projects) })).filter((x) => x.e.level !== 'confirmed');
  const unsettled = gaps.filter(({ r }) => !resume.gaps.some((g) => g.requirement === r.text)).length;
  const aiSynopsis = resume.aiWording.synopsis && currentWording(resume.tailored, developer, projects).synopsis !== null;
  const setProjects = (projectIds: string[]) => save.mutate({ projectIds });
  const move = (i: number, by: number) => {
    const ids = [...resume.projectIds];
    [ids[i], ids[i + by]] = [ids[i + by]!, ids[i]!];
    setProjects(ids);
  };
  const why = (p: Project) => requirements.filter((r) => shows(p, r)).map((r) => r.text).join(', ');
  const busy = save.isPending || make.isPending || tailor.isPending;

  return (
    <main className="page wide">
      <div className="heading">
        <div><h1>{developer.name}{request && ` for ${request.client}`}</h1><p>{chosen.length} of {projects.length} projects on the resume</p></div>
        {request ? <Link className="button" to={`/requests/${request.id}/matches`}>Back to matches</Link> : <Link className="button" to={`/developers/${developer.id}`}>Back to profile</Link>}
      </div>
      <div className="split">
        <div className="controls">
          <ErrorNote error={save.error} />
          {request && <Gaps detail={detail.data} gaps={gaps} busy={busy} save={(g) => save.mutateAsync({ gaps: g })} />}
          {request && <Wording detail={detail.data} chosen={chosen} busy={busy} tailor={tailor} save={(aiWording) => save.mutate({ aiWording })} />}
          <section><h2>Projects on the resume</h2>
            {chosen.length === 0 && <p>None yet. Only projects {developer.name} has confirmed can be added.</p>}
            <ol className="picked">{chosen.map((p, i) => <li key={p.id}>
              <strong>{p.name}</strong>
              {p.status !== 'confirmed' ? <span className="none">Not confirmed any more. Take it off, or ask {developer.name} to confirm it.</span> : why(p) && <span>Shows {why(p)}</span>}
              <div className="actions">
                <button className="link" disabled={busy || i === 0} aria-label={`Move ${p.name} up`} onClick={() => move(i, -1)}>Move up</button>
                <button className="link" disabled={busy || i === chosen.length - 1} aria-label={`Move ${p.name} down`} onClick={() => move(i, 1)}>Move down</button>
                <button className="link" disabled={busy} aria-label={`Take ${p.name} off`} onClick={() => setProjects(resume.projectIds.filter((x) => x !== p.id))}>Take off</button>
              </div></li>)}</ol>
          </section>
          {others.length > 0 && <section><h2>Other projects</h2><ul className="rows">{others.map((p) => <li key={p.id}>
            <div><strong>{p.name}</strong><span>{p.status === 'confirmed' ? why(p) && `Shows ${why(p)}` : `Waiting for ${developer.name} to confirm`}</span></div>
            {p.status === 'confirmed' && <button disabled={busy} aria-label={`Add ${p.name}`} onClick={() => setProjects([...resume.projectIds, p.id])}>Add</button>}
          </li>)}</ul></section>}
          <form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate({ title }); }}>
            <Field label="Title on the resume"><input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            {title !== resume.title && <div className="actions"><button disabled={busy}>Save title</button></div>}
          </form>
          {aiSynopsis ? <p>The synopsis uses the AI wording. Turn that off above to choose points by hand.</p> : <fieldset className="checks"><legend>Synopsis points</legend>{developer.synopsis.map((s) => <label key={s}>
            <input type="checkbox" disabled={busy} checked={resume.synopsis.includes(s)} onChange={(e) => save.mutate({ synopsis: developer.synopsis.filter((x) => (x === s ? e.target.checked : resume.synopsis.includes(x))) })} /><span>{s}</span>
          </label>)}</fieldset>}
        </div>
        <section className="preview" aria-label="Resume preview">
          <div className="actions">
            <button className="primary" disabled={busy || chosen.length === 0} onClick={() => make.mutate('pdf')}>{make.isPending && make.variables === 'pdf' ? 'Making PDF' : 'Download PDF'}</button>
            <button disabled={busy || chosen.length === 0} onClick={() => make.mutate('docx')}>{make.isPending && make.variables === 'docx' ? 'Making DOCX' : 'Download DOCX'}</button>
          </div>
          {unsettled > 0 && <p>{unsettled === 1 ? '1 requirement is' : `${unsettled} requirements are`} not settled yet. The resume says nothing about {unsettled === 1 ? 'it' : 'them'}.</p>}
          <ErrorNote error={make.error ?? again.error ?? preview.error} />
          <iframe title="Resume preview" sandbox="" srcDoc={preview.data?.html ?? ''} />
          {exports.length > 0 && <><h2>Already made</h2><ul className="rows">{exports.map((e) => <li key={e.id}>
            <div><strong>{e.fileName}</strong><span>{new Date(e.createdAt).toLocaleString()} by {e.createdBy}</span></div><button onClick={() => again.mutate(e)} aria-label={`Download ${e.fileName} again`}>Download</button></li>)}</ul></>}
        </section>
      </div>
    </main>
  );
}
