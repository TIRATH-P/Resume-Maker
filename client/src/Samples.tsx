import { useMutation } from '@tanstack/react-query';
import type { UseMutationResult } from '@tanstack/react-query';
import { useState } from 'react';
import type { Resume, SampleProject } from '@resume/shared';
import { ErrorNote, Field, toItems, toLines } from './ui.tsx';

type Save = (samples: SampleProject[]) => Promise<unknown>;

/** Examples written from the job description. They print in their own section, which says they are not past work. */
export function Samples({ samples, busy, write, save }: { samples: SampleProject[] | null; busy: boolean; write: UseMutationResult<Resume, Error, void>; save: Save }) {
  const [editing, setEditing] = useState<number | null>(null);
  const change = (i: number, next: SampleProject) => save(samples!.map((s, n) => (n === i ? next : s)));
  return (
    <section>
      <h2>Sample projects for this job description</h2>
      <p>Invented by AI. The resume prints them under “Sample projects for your requirements” and says they are not past work.</p>
      <ErrorNote error={write.error} />
      {Boolean(samples?.length) && <div className="panel list">{samples!.map((s, i) => (
        <div key={`${i}-${s.name}`}>
          <label className="pick"><input type="checkbox" disabled={busy} checked={s.onResume} onChange={(e) => { change(i, { ...s, onResume: e.target.checked }).catch(() => {}); }} /><span>{s.name}</span></label>
          {editing === i ? <Edit sample={s} save={(next) => change(i, next)} close={() => setEditing(null)} /> : (
            <details className="more under">
              <summary>Read or edit</summary>
              <p>{s.description}</p>
              <ul>{s.features.map((f, n) => <li key={n}>{f}</li>)}</ul>
              {s.technologies.length > 0 && <p><b>Technologies:</b> {s.technologies.join(', ')}</p>}
              {s.covers.length > 0 && <p><b>Relates to:</b> {s.covers.join(', ')}</p>}
              <button disabled={busy} onClick={() => setEditing(i)}>Edit</button>
            </details>
          )}
        </div>
      ))}</div>}
      {!write.isPending && <div className="actions"><button disabled={busy || editing !== null} onClick={() => write.mutate()}>{samples?.length ? 'Replace with new ones' : 'Write sample projects'}</button></div>}
    </section>
  );
}

function Edit({ sample, save, close }: { sample: SampleProject; save: (next: SampleProject) => Promise<unknown>; close: () => void }) {
  const [f, setF] = useState({ name: sample.name, description: sample.description, features: sample.features.join('\n'), technologies: sample.technologies.join(', ') });
  const keep = useMutation({
    mutationFn: () => save({ ...sample, name: f.name, description: f.description, features: toLines(f.features), technologies: toItems(f.technologies) }),
    onSuccess: close,
  });
  return (
    <form className="form panel inset" onSubmit={(e) => { e.preventDefault(); keep.mutate(); }}>
      <Field label="Name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="What it would do"><textarea required rows={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Field label="What we would build" hint="One per line"><textarea rows={6} value={f.features} onChange={(e) => setF({ ...f, features: e.target.value })} /></Field>
      <Field label="Suggested technologies" hint="Separated by commas"><input value={f.technologies} onChange={(e) => setF({ ...f, technologies: e.target.value })} /></Field>
      <ErrorNote error={keep.error} />
      <div className="actions"><button className="primary" disabled={keep.isPending}>Save sample project</button><button type="button" onClick={close}>Cancel</button></div>
    </form>
  );
}
