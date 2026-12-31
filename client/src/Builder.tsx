import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { currentWording, findEvidence, shows } from '@resume/shared';
import type { ClientRequest, Developer, ExportInfo, Project, Question, Resume, ResumeInput } from '@resume/shared';
import { api, download } from './api.ts';
import { Gaps } from './Gaps.tsx';
import { Samples } from './Samples.tsx';
import { ErrorNote, Field, Icon, Page, Tabs, Waiting } from './ui.tsx';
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
  const write = useMutation({
    mutationFn: () => api<Resume>(`/resumes/${id}/samples`, 'POST', { revision: resume!.revision }),
    onSuccess: (saved) => client.setQueryData<Detail>(key, (d) => d && { ...d, resume: saved }),
  });
  // A new resume for a client gets its sample projects without being asked, once.
  const started = useRef('');
  const waiting = resume?.samples === null && detail.data?.request != null;
  useEffect(() => {
    if (!waiting || started.current === id) return;
    // The timer keeps React's development double run from sending this twice.
    const timer = setTimeout(() => { started.current = id; write.mutate(); });
    return () => clearTimeout(timer);
  }, [waiting, id]);
  const make = useMutation({
    mutationFn: async (format: 'pdf' | 'docx') => {
      const made = await api<ExportInfo>(`/resumes/${id}/export`, 'POST', { format, revision: resume!.revision });
      await client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: ['requests'] });
      await download(`/exports/${made.id}/file`, made.fileName);
    },
  });
  const again = useMutation({ mutationFn: (e: ExportInfo) => download(`/exports/${e.id}/file`, e.fileName) });

  if (!detail.data || !resume) return <Waiting error={detail.error} />;
  const { developer, projects, request, questions, exports } = detail.data;
  const requirements = request?.requirements ?? [];
  const chosen = resume.projectIds.map((p) => projects.find((x) => x.id === p)).filter((p) => p !== undefined);
  const others = projects.filter((p) => !resume.projectIds.includes(p.id));
  const gaps = requirements.map((r) => ({ r, e: findEvidence(r, developer, projects) })).filter((x) => x.e.level !== 'confirmed');
  const sampled = new Set(resume.samples?.filter((s) => s.onResume).flatMap((s) => s.covers));
  const unsettled = gaps.filter(({ r }) => !sampled.has(r.text) && !resume.gaps.some((g) => g.requirement === r.text)).length;
  const aiSynopsis = resume.aiWording.synopsis && currentWording(resume.tailored, developer, projects).synopsis !== null;
  const setProjects = (projectIds: string[]) => save.mutate({ projectIds });
  const move = (i: number, by: number) => {
    const ids = [...resume.projectIds];
    [ids[i], ids[i + by]] = [ids[i + by]!, ids[i]!];
    setProjects(ids);
  };
  const why = (p: Project) => requirements.filter((r) => shows(p, r)).map((r) => r.text).join(', ');
  const busy = save.isPending || make.isPending || tailor.isPending || write.isPending;

  const projectsTab = (
    <>
      <section><h2>Projects on the resume</h2>
        <p>{chosen.length ? 'They print in this order. ' : 'None yet. '}Only projects {developer.name} has confirmed can be added.</p>
        {chosen.length > 0 && <ol className="picked list panel">{chosen.map((p, i) => <li key={p.id}>
          <div className="name"><strong>{p.name}</strong>
            {p.status !== 'confirmed' ? <span className="unconfirmed">Not confirmed any more. Take it off, or ask {developer.name} to confirm it.</span> : why(p) && <span>Shows {why(p)}</span>}</div>
          <button className="icon" disabled={busy || i === 0} aria-label={`Move ${p.name} up`} title="Move up" onClick={() => move(i, -1)}><Icon name="up" /></button>
          <button className="icon" disabled={busy || i === chosen.length - 1} aria-label={`Move ${p.name} down`} title="Move down" onClick={() => move(i, 1)}><Icon name="down" /></button>
          <button className="icon" disabled={busy} aria-label={`Take ${p.name} off`} title="Take off" onClick={() => setProjects(resume.projectIds.filter((x) => x !== p.id))}><Icon name="close" /></button>
        </li>)}</ol>}
      </section>
      {others.length > 0 && <section><h2>Other projects</h2><ul className="list panel">{others.map((p) => <li className="line" key={p.id}>
        <div className="name"><strong>{p.name}</strong>{why(p) && <span>Shows {why(p)}</span>}</div>
        {p.status === 'confirmed' ? <button disabled={busy} aria-label={`Add ${p.name}`} onClick={() => setProjects([...resume.projectIds, p.id])}>Add</button> : <span className="tag wait">Waiting for {developer.name}</span>}
      </li>)}</ul></section>}
    </>
  );
  const summaryTab = (
    <div className="panel pad form">
      <form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate({ title }); }}>
        <Field label="Title on the resume"><input required value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        {title !== resume.title && <div className="actions"><button disabled={busy}>Save title</button></div>}
      </form>
      {aiSynopsis ? <p>The summary uses the AI wording. Turn that off under Wording to choose points by hand.</p> : <fieldset style={{ gap: 0 }}><legend>Summary points</legend>{developer.synopsis.map((s) => <label className="pick text" key={s}>
        <input type="checkbox" disabled={busy} checked={resume.synopsis.includes(s)} onChange={(e) => save.mutate({ synopsis: developer.synopsis.filter((x) => (x === s ? e.target.checked : resume.synopsis.includes(x))) })} /><span>{s}</span>
      </label>)}{developer.synopsis.length === 0 && <p className="sub">The profile has no summary points.</p>}</fieldset>}
    </div>
  );
  return (
    <Page title={request ? `${developer.name} for ${request.client}` : `${developer.name}'s resume`}
      here={request ? developer.name : 'Resume'} trail={request ? [['Requests', '/requests'], [request.client, `/requests/${request.id}/matches`]] : [['Knowledge base', '/developers'], [developer.name, `/developers/${developer.id}`]]}
      about={<>{chosen.length} of {projects.length} projects on the resume.{unsettled > 0 && ` ${unsettled === 1 ? '1 requirement is' : `${unsettled} requirements are`} not settled yet, so the resume says nothing about ${unsettled === 1 ? 'it' : 'them'}.`}</>}
      actions={<>
        <button disabled={busy || chosen.length === 0} onClick={() => make.mutate('docx')}><Icon name="download" />{make.isPending && make.variables === 'docx' ? 'Making DOCX' : 'Download DOCX'}</button>
        <button className="primary" disabled={busy || chosen.length === 0} onClick={() => make.mutate('pdf')}><Icon name="download" />{make.isPending && make.variables === 'pdf' ? 'Making PDF' : 'Download PDF'}</button>
      </>}>
      <ErrorNote error={save.error ?? make.error ?? again.error ?? preview.error} />
      <div className="split">
        <div className="controls">
          <Tabs label="Edit the resume" tabs={[
            { id: 'projects', label: 'Projects', count: chosen.length, panel: projectsTab },
            ...(request ? [
              { id: 'missing', label: 'Missing', count: unsettled, panel: <Gaps detail={detail.data} gaps={gaps} busy={busy} save={(g) => save.mutateAsync({ gaps: g })} /> },
              { id: 'samples', label: 'Samples', count: resume.samples?.filter((s) => s.onResume).length, panel: <Samples samples={resume.samples} busy={busy} write={write} save={(samples) => save.mutateAsync({ samples })} /> },
              { id: 'wording', label: 'Wording', panel: <Wording detail={detail.data} chosen={chosen} busy={busy} tailor={tailor} save={(aiWording) => save.mutate({ aiWording })} /> },
            ] : []),
            { id: 'summary', label: 'Summary', panel: summaryTab },
          ]} />
          {write.isPending && <p role="status">Writing sample projects, this can take a minute</p>}
          {exports.length > 0 && <section><h2>Already made</h2><ul className="list panel">{exports.map((e) => <li className="line" key={e.id}>
            <div className="name"><strong>{e.fileName}</strong><span>{new Date(e.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} by {e.createdBy}</span></div><button onClick={() => again.mutate(e)} aria-label={`Download ${e.fileName} again`}>Download</button></li>)}</ul></section>}
        </div>
        <section className="preview" aria-label="Resume preview">{/* Scripts stay blocked. Without allow-same-origin Edge draws the frame in a separate process and sometimes leaves it blank. */}
          {preview.data ? <iframe key={preview.data.html} title="Resume preview" sandbox="allow-same-origin" srcDoc={preview.data.html} /> : !preview.error && <p role="status">Loading the preview</p>}</section>
      </div>
    </Page>
  );
}
