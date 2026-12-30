import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { ClientRequest, ExtractResult, Requirement, RequestInput, RequestSummary } from '@resume/shared';
import { api, sendFile } from './api.ts';
import { ErrorNote, Field, toItems } from './ui.tsx';

export const showDate = (d: string) => (d ? new Date(`${d}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '');

export function RequestList() {
  const list = useQuery({ queryKey: ['requests'], queryFn: () => api<RequestSummary[]>('/requests') });
  return (
    <main className="page">
      <div className="heading"><h1>Requests</h1><Link className="button primary" to="/requests/new">New request</Link></div>
      <ErrorNote error={list.error} />
      {list.data?.length === 0 && <p>No requests yet. Add the job description a client sent you.</p>}
      <ul className="rows">
        {list.data?.map((r) => (
          <li key={r.id}>
            <Link to={`/requests/${r.id}/matches`}><strong>{r.client}</strong><span>{r.role || 'No role given'}</span></Link>
            <span>{r.requirementCount} requirements{r.dueDate && `, send by ${showDate(r.dueDate)}`}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}

const empty: RequestInput = { client: '', dueDate: '', role: '', minYears: null, jdText: '', requirements: [] };

export function RequestPage() {
  const { id } = useParams();
  const found = useQuery({ queryKey: ['request', id], queryFn: () => api<ClientRequest>(`/requests/${id}`), enabled: Boolean(id) });
  if (id && found.isPending) return <main className="page"><p>Loading</p></main>;
  if (id && !found.data) return <main className="page"><ErrorNote error={found.error} /></main>;
  return <main className="page"><h1>{id ? 'Edit request' : 'New request'}</h1><RequestForm key={found.data?.revision ?? 'new'} existing={found.data} /></main>;
}

type Row = Omit<Requirement, 'anyOf'> & { look: string };
const toRow = ({ anyOf, ...r }: Requirement): Row => ({ ...r, look: anyOf.join(', ') });

function RequestForm({ existing }: { existing?: ClientRequest }) {
  const go = useNavigate();
  const client = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const start = existing ?? empty;
  const [f, setF] = useState({ client: start.client, dueDate: start.dueDate, role: start.role, years: start.minYears?.toString() ?? '', jdText: start.jdText });
  const [rows, setRows] = useState<Row[]>(() => start.requirements.map(toRow));

  const upload = useMutation({
    mutationFn: (picked: File) => sendFile<{ text: string }>('/requests/read-file', picked),
    onSuccess: ({ text }) => setF((x) => ({ ...x, jdText: text })),
  });
  const read = useMutation({
    mutationFn: () => api<ExtractResult>('/requests/extract', 'POST', { jdText: f.jdText }),
    onSuccess: (r) => {
      setRows(r.requirements.map(toRow));
      setF((x) => ({ ...x, role: r.role || x.role, years: r.minYears?.toString() ?? x.years }));
    },
  });
  const save = useMutation({
    mutationFn: () => {
      const input: RequestInput = {
        client: f.client, dueDate: f.dueDate, role: f.role, minYears: f.years === '' ? null : Number(f.years), jdText: f.jdText,
        requirements: rows.map(({ look, ...r }) => ({ ...r, anyOf: toItems(look).length ? toItems(look) : [r.text] })),
      };
      return existing
        ? api<ClientRequest>(`/requests/${existing.id}`, 'PUT', { ...input, revision: existing.revision })
        : api<ClientRequest>('/requests', 'POST', input);
    },
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: ['requests'] });
      void client.invalidateQueries({ queryKey: ['matches', saved.id] });
      client.setQueryData(['request', saved.id], saved);
      go(`/requests/${saved.id}/matches`);
    },
  });
  const change = (id: string, part: Partial<Row>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...part } : r)));
  const add = (priority: Row['priority']) => setRows((all) => [...all, { id: crypto.randomUUID(), text: '', priority, look: '', quote: '' }]);
  const busy = upload.isPending || read.isPending;

  const group = (priority: Row['priority'], title: string, move: string) => (
    <fieldset>
      <legend>{title}</legend>
      {rows.filter((r) => r.priority === priority).map((r) => (
        <div className="requirement" key={r.id}>
          <div className="pair">
            <Field label="Requirement"><input required value={r.text} onChange={(e) => change(r.id, { text: e.target.value })} /></Field>
            <Field label="Counts if a project mentions any of"><input value={r.look} placeholder={r.text} onChange={(e) => change(r.id, { look: e.target.value })} /></Field>
          </div>
          {r.quote && <p className="quote">From the JD: “{r.quote}”</p>}
          <div className="actions">
            <button type="button" className="link" onClick={() => change(r.id, { priority: priority === 'must' ? 'nice' : 'must' })}>{move}</button>
            <button type="button" className="link" aria-label={`Remove ${r.text || 'this requirement'}`} onClick={() => setRows((all) => all.filter((x) => x.id !== r.id))}>Remove</button>
          </div>
        </div>
      ))}
      <button type="button" onClick={() => add(priority)}>Add {title.toLowerCase()}</button>
    </fieldset>
  );
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="pair">
        <Field label="Client"><input required value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} /></Field>
        <Field label="Send by"><input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
      </div>
      <Field label="Job description"><textarea required rows={12} value={f.jdText} onChange={(e) => setF({ ...f, jdText: e.target.value })} /></Field>
      <p className="notice">Demo only: this uses Google's free AI tier, and Google may use the text to improve its products. Don't use real client job descriptions.</p>
      <div className="actions">
        <input ref={file} type="file" hidden accept=".pdf,.docx" aria-label="Job description file" onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) upload.mutate(picked);
          e.target.value = '';
        }} />
        <button type="button" disabled={busy} onClick={() => file.current?.click()}>{upload.isPending ? 'Opening file' : 'Upload PDF or DOCX'}</button>
        <button type="button" className={rows.length ? '' : 'primary'} disabled={busy || f.jdText.trim().length < 20} onClick={() => read.mutate()}>{read.isPending ? 'Reading, this can take a minute' : rows.length ? 'Read again and replace the list' : 'Read requirements with AI'}</button>
      </div>
      <ErrorNote error={upload.error ?? read.error} />
      {read.data?.requirements.length === 0 && <p role="status">No skills were found in that text. Add them by hand below.</p>}
      <div className="pair">
        <Field label="Role"><input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
        <Field label="Minimum years"><input type="number" min={0} max={60} step="any" value={f.years} onChange={(e) => setF({ ...f, years: e.target.value })} /></Field>
      </div>
      {group('must', 'Must have', 'Make nice to have')}
      {group('nice', 'Nice to have', 'Make must have')}
      <ErrorNote error={save.error} />
      <div className="actions"><button className="primary" disabled={busy || save.isPending || rows.length === 0}>Save and find developers</button><button type="button" onClick={() => go(existing ? `/requests/${existing.id}/matches` : '/requests')}>Cancel</button></div>
    </form>
  );
}
