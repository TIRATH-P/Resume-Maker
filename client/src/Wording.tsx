import type { UseMutationResult } from '@tanstack/react-query';
import { currentWording } from '@resume/shared';
import type { Project, Resume } from '@resume/shared';
import type { Detail } from './Builder.tsx';
import { ErrorNote } from './ui.tsx';

/** Runs the AI wording and lets the BDE compare it with the original, part by part. */
export function Wording({ detail, chosen, busy, tailor, save }: {
  detail: Detail; chosen: Project[]; busy: boolean; tailor: UseMutationResult<Resume, Error, void>; save: (use: Resume['aiWording']) => void;
}) {
  const { resume, developer, projects, request } = detail;
  const { tailored, aiWording: use } = resume;
  const now = currentWording(tailored, developer, projects);
  const reworded = chosen.flatMap((p) => { const ai = now.projects.find((x) => x.id === p.id); return ai ? [{ p, ai }] : []; });
  const unchanged = chosen.filter((p) => !now.projects.some((x) => x.id === p.id));
  const outOfDate = tailored && ((tailored.synopsis && !now.synopsis) || tailored.projects.length > now.projects.length);
  return (
    <section>
      <h2>Wording for {request!.client}</h2>
      <p>AI rewords the summary and project descriptions to put what the client asks for first. It works only from confirmed projects and the profile. {developer.name}'s name is not sent, but the project text is, and on the free tier Google may use it to improve its products.</p>
      <ErrorNote error={tailor.error} />
      <div className="actions"><button disabled={busy || chosen.length === 0} onClick={() => tailor.mutate()}>{tailor.isPending ? 'Rewording, this can take a minute' : tailored ? 'Reword again' : 'Reword with AI'}</button></div>
      {tailored && <>
        {outOfDate && <p className="notice">The profile or a project changed after this was written, so the original wording is back for those parts. Reword again to update it.</p>}
        <p>Read each part before you send it. The app checks tools, names and numbers against the library, but it can't judge meaning.</p>
        <div className="panel list">{now.synopsis && <div>
          <label className="pick"><input type="checkbox" disabled={busy} checked={use.synopsis} onChange={(e) => save({ ...use, synopsis: e.target.checked })} />Use AI wording for the summary</label>
          <details className="more under"><summary>Compare</summary><b>AI</b><ul>{now.synopsis.map((s) => <li key={s}>{s}</li>)}</ul><b>Original</b><ul>{resume.synopsis.map((s) => <li key={s}>{s}</li>)}</ul></details></div>}
        {reworded.map(({ p, ai }) => <div key={p.id}>
          <label className="pick"><input type="checkbox" disabled={busy} checked={use.projectIds.includes(p.id)} onChange={(e) => save({ ...use, projectIds: e.target.checked ? [...use.projectIds, p.id] : use.projectIds.filter((x) => x !== p.id) })} />Use AI wording for {p.name}</label>
          <details className="more under"><summary>Compare</summary><p><b>AI:</b> {ai.description}</p><p><b>Original:</b> {p.description}</p>
            {ai.keep.length < p.responsibilities.length && <p>Shows the {ai.keep.length} most relevant of {p.responsibilities.length} responsibilities, word for word.</p>}</details></div>)}</div>
        {unchanged.length > 0 && <p>Original wording: {unchanged.map((p) => p.name).join(', ')}.</p>}
        {tailored.rejected.length > 0 && <details className="more"><summary>{tailored.rejected.length === 1 ? '1 AI passage was' : `${tailored.rejected.length} AI passages were`} not used</summary>
          <p>The library does not back up these words.</p><ul>{tailored.rejected.map((x, i) => <li key={i}><b>{x.words.join(', ')}:</b> {x.text}</li>)}</ul></details>}
      </>}
    </section>
  );
}
