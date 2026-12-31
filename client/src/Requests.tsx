import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { ClientRequest, ExtractResult, Requirement, RequestInput, RequestSummary } from '@resume/shared';
import { api, sendFile } from './api.ts';
import { ErrorNote, Field, Icon, Page, Waiting, toItems } from './ui.tsx';

export const showDate = (d: string) => (d ? new Date(`${d}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** Whole days from today to the send-by date. Negative when it has passed, null when there is none. */
export const daysLeft = (d: string) => (d ? Math.round((new Date(`${d}T00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000) : null);

function DueTag({ request: r }: { request: RequestSummary }) {
  const days = daysLeft(r.dueDate);
  if (r.resumeMade) return <span className="tag done">Resume made</span>;
  if (days === null || days > 1) return null;
  return <span className="tag wait">{days === 1 ? 'Tomorrow' : days === 0 ? 'Today' : days === -1 ? '1 day late' : `${-days} days late`}</span>;
}

export function RequestRow({ request: r }: { request: RequestSummary }) {
  const date = r.dueDate ? new Date(`${r.dueDate}T00:00`) : null;
  return (
    <li className="flush"><Link className="request" to={`/requests/${r.id}/matches`}>
      <span className="day">{date ? <><b>{date.getDate()}</b>{date.toLocaleDateString('en-GB', { month: 'short' })}{date.getFullYear() !== new Date().getFullYear() && Math.abs(daysLeft(r.dueDate)!) > 180 && ` ${date.getFullYear()}`}</> : 'No date'}</span>
      <span className="name"><strong>{r.client}</strong><span>{r.role || 'No role given'}</span></span>
      <span className="count">{r.requirementCount} {r.requirementCount === 1 ? 'requirement' : 'requirements'}</span>
      <span><DueTag request={r} /></span>
      <Icon name="next" size={18} />
    </Link></li>
  );
}

export function RequestList() {
  const list = useQuery({ queryKey: ['requests'], queryFn: () => api<RequestSummary[]>('/requests') });
  return (
    <Page title="Requests" about="Newest first" actions={<Link className="button primary" to="/requests/new"><Icon name="plus" />New request</Link>}>
      <ErrorNote error={list.error} />
      {list.data?.length === 0 && <p>No requests yet. Add the job description a client sent you.</p>}
      {Boolean(list.data?.length) && <ul className="list panel">{list.data!.map((r) => <RequestRow key={r.id} request={r} />)}</ul>}
    </Page>
  );
}

const empty: RequestInput = { client: '', dueDate: '', role: '', minYears: null, jdText: '', requirements: [] };

export function RequestPage() {
  const { id } = useParams();
  const found = useQuery({ queryKey: ['request', id], queryFn: () => api<ClientRequest>(`/requests/${id}`), enabled: Boolean(id) });
  if (id && !found.data) return <Waiting error={found.error} />;
  return (
    <Page title={id ? 'Edit request' : 'New request'} trail={[['Requests', '/requests'], ...(found.data ? [[found.data.client, `/requests/${id}/matches`] as [string, string]] : [])]}>
      <RequestForm key={found.data?.revision ?? 'new'} existing={found.data} />
    </Page>
  );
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
  const [open, setOpen] = useState<string | null>(null);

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
  const add = (priority: Row['priority']) => {
    const id = crypto.randomUUID();
    setRows((all) => [...all, { id, text: '', priority, look: '', quote: '' }]);
    setOpen(id);
  };
  const busy = upload.isPending || read.isPending;

  const group = (priority: Row['priority'], title: string, move: string) => {
    const list = rows.filter((r) => r.priority === priority);
    return (
      <div role="group" aria-label={title}>
        <div className="line"><h3>{title} <span className="sub">{list.length}</span></h3><button type="button" className="link" aria-label={`Add ${title.toLowerCase()}`} onClick={() => add(priority)}>Add one</button></div>
        <ul className="wanted">{list.map((r) => {
          // A row without text stays open, so the form can point at the empty field.
          const editing = open === r.id || !r.text.trim();
          return (
            <li key={r.id}>
              <div className="line">
                <div className="name"><strong>{r.text || 'New requirement'}</strong><span>Counts if a project mentions {r.look || r.text || 'it'}</span></div>
                <div className="actions">
                  <button type="button" className="link" onClick={() => change(r.id, { priority: priority === 'must' ? 'nice' : 'must' })}>{move}</button>
                  <button type="button" className="link" aria-expanded={editing} aria-label={`${editing ? 'Finish editing' : 'Edit'} ${r.text || 'this requirement'}`} onClick={() => setOpen(editing ? null : r.id)}>{editing ? 'Done' : 'Edit'}</button>
                </div>
              </div>
              {editing && <>
                <div className="pair">
                  <Field label="Requirement"><input required autoFocus value={r.text} onChange={(e) => change(r.id, { text: e.target.value })} /></Field>
                  <Field label="Counts if a project mentions any of"><input value={r.look} placeholder={r.text} onChange={(e) => change(r.id, { look: e.target.value })} /></Field>
                </div>
                {r.quote && <p className="quote">From the JD: “{r.quote}”</p>}
                <button type="button" className="link" aria-label={`Remove ${r.text || 'this requirement'}`} onClick={() => setRows((all) => all.filter((x) => x.id !== r.id))}>Remove</button>
              </>}
            </li>
          );
        })}</ul>
      </div>
    );
  };
  return (
    <form className="columns even" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="panel pad form">
        <div className="pair">
          <Field label="Client"><input required value={f.client} onChange={(e) => setF({ ...f, client: e.target.value })} /></Field>
          <Field label="Send by"><input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
        </div>
        <Field label="Job description"><textarea required rows={17} value={f.jdText} onChange={(e) => setF({ ...f, jdText: e.target.value })} /></Field>
        <div className="actions">
          <input ref={file} type="file" hidden accept=".pdf,.docx" aria-label="Job description file" onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) upload.mutate(picked);
            e.target.value = '';
          }} />
          <button type="button" disabled={busy} onClick={() => file.current?.click()}><Icon name="upload" />{upload.isPending ? 'Opening file' : 'Upload PDF or DOCX'}</button>
          <button type="button" className={rows.length ? '' : 'primary'} disabled={busy || f.jdText.trim().length < 20} onClick={() => read.mutate()}>{read.isPending ? 'Reading, this can take a minute' : rows.length ? 'Read again and replace the list' : 'Read requirements with AI'}</button>
        </div>
        <ErrorNote error={upload.error ?? read.error} />
        <p className="fine">Demo only: this uses Google's free AI tier, and Google may use the text to improve its products. Don't use real client job descriptions.</p>
      </div>
      <div className="panel">
        <div className="pad form">
          <div><h2>What the client asks for</h2><p className="sub" role="status">{read.data?.requirements.length === 0 ? 'No skills were found in that text. Add them by hand.' : rows.length ? 'Move or edit anything that is wrong.' : 'Read the job description with AI, or add each requirement by hand.'}</p></div>
          <div className="pair">
            <Field label="Role"><input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
            <Field label="Minimum years"><input type="number" min={0} max={60} step="any" value={f.years} onChange={(e) => setF({ ...f, years: e.target.value })} /></Field>
          </div>
          {group('must', 'Must have', 'Make nice to have')}
          {group('nice', 'Nice to have', 'Make must have')}
          <ErrorNote error={save.error} />
        </div>
        <div className="actions foot"><button className="primary" disabled={busy || save.isPending || rows.length === 0}>Save and find developers</button><button type="button" onClick={() => go(existing ? `/requests/${existing.id}/matches` : '/requests')}>Cancel</button></div>
      </div>
    </form>
  );
}
