import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { DeveloperInput } from '@resume/shared';
import { ErrorNote, Field, toItems, toLines } from './ui.tsx';

interface Row { key: number; a: string; b: string; c: string }

export function ProfileForm<T>({ initial, save, onSaved, onCancel }: {
  initial: DeveloperInput;
  save: (input: DeveloperInput) => Promise<T>;
  onSaved: (saved: T) => void;
  onCancel: () => void;
}) {
  const next = useRef(0);
  const row = (a = '', b = '', c = ''): Row => ({ key: next.current++, a, b, c });
  const [f, setF] = useState({ name: initial.name, title: initial.title, experience: initial.experience, education: initial.education, synopsis: initial.synopsis.join('\n') });
  const [skills, setSkills] = useState(() => initial.skills.map((s) => row(s.group, s.items.join(', '))));
  const [certs, setCerts] = useState(() => initial.certifications.map((c) => row(c.name, c.url)));
  const [tools, setTools] = useState(() => initial.aiTools.map((t) => row(t.name, t.usage, t.level)));
  const submit = useMutation({
    mutationFn: () => save({
      ...f,
      synopsis: toLines(f.synopsis),
      skills: skills.map((s) => ({ group: s.a, items: toItems(s.b) })),
      certifications: certs.map((c) => ({ name: c.a, url: c.b.trim() })),
      aiTools: tools.map((t) => ({ name: t.a, usage: t.b, level: t.c })),
    }),
    onSuccess: onSaved,
  });
  const input = (key: 'name' | 'title' | 'experience' | 'education', label: string, required = false) => (
    <Field label={label}><input required={required} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></Field>
  );
  return (
    <form className="form panel" onSubmit={(e) => { e.preventDefault(); submit.mutate(); }}>
      <div className="pair">{input('name', 'Name', true)}{input('title', 'Title', true)}</div>
      <div className="pair">{input('experience', 'Experience')}{input('education', 'Education')}</div>
      <Field label="Summary" hint="One point per line"><textarea rows={10} value={f.synopsis} onChange={(e) => setF({ ...f, synopsis: e.target.value })} /></Field>
      <Rows title="Skills" add="Add skill group" rows={skills} set={setSkills} make={row} a="Group" b="Skills, separated by commas" long />
      <Rows title="Certifications" add="Add certificate" rows={certs} set={setCerts} make={row} a="Certificate" b="Link" />
      <Rows title="AI tools" add="Add AI tool" rows={tools} set={setTools} make={row} a="Tool" b="How it is used" c="Proficiency" long />
      <ErrorNote error={submit.error} />
      <div className="actions"><button className="primary" disabled={submit.isPending}>Save profile</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function Rows({ title, add, rows, set, make, a, b, c, long }: {
  title: string; add: string; rows: Row[]; set: (rows: Row[]) => void; make: () => Row; a: string; b: string; c?: string; long?: boolean;
}) {
  const change = (key: number, part: Partial<Row>) => set(rows.map((r) => (r.key === key ? { ...r, ...part } : r)));
  return (
    <fieldset>
      <legend>{title}</legend>
      {rows.map((r) => (
        <div className="row" key={r.key}>
          <Field label={a}><input required value={r.a} onChange={(e) => change(r.key, { a: e.target.value })} /></Field>
          <Field label={b}>{long
            ? <textarea rows={2} value={r.b} onChange={(e) => change(r.key, { b: e.target.value })} />
            : <input type="url" value={r.b} onChange={(e) => change(r.key, { b: e.target.value })} />}</Field>
          {c && <Field label={c}><input value={r.c} onChange={(e) => change(r.key, { c: e.target.value })} /></Field>}
          <button type="button" className="link" aria-label={`Remove ${r.a || 'this row'}`} onClick={() => set(rows.filter((x) => x.key !== r.key))}>Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => set([...rows, make()])}>{add}</button>
    </fieldset>
  );
}
