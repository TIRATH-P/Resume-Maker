import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { Project, ProjectInput } from '@resume/shared';
import { api } from './api.ts';
import { ErrorNote, Field, toItems, toLines } from './ui.tsx';

export function ProjectForm({ developerId, project, onSaved, onCancel }: {
  developerId: string; project?: Project; onSaved: () => void; onCancel: () => void;
}) {
  const [f, setF] = useState({
    name: project?.name ?? '', role: project?.role ?? '', description: project?.description ?? '',
    responsibilities: project?.responsibilities.join('\n') ?? '', technologies: project?.technologies.join(', ') ?? '',
    kind: project?.kind ?? ('client' as ProjectInput['kind']),
  });
  const save = useMutation({
    mutationFn: () => {
      const input: ProjectInput = { ...f, responsibilities: toLines(f.responsibilities), technologies: toItems(f.technologies) };
      return project
        ? api<Project>(`/projects/${project.id}`, 'PUT', { ...input, revision: project.revision })
        : api<Project>(`/developers/${developerId}/projects`, 'POST', input);
    },
    onSuccess: onSaved,
  });
  return (
    <form className="form panel" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <h2>{project ? `Edit ${project.name}` : 'Add a project'}</h2>
      {project?.status === 'confirmed' && <p>Saving a change removes the confirmation. The developer will need to confirm it again.</p>}
      <div className="pair">
        <Field label="Project name"><input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Role"><input required value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
      </div>
      <Field label="Type"><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ProjectInput['kind'] })}>
        <option value="client">Client project</option><option value="demo">Demo project</option>
      </select></Field>
      <Field label="Description" hint="Can be empty if you list responsibilities"><textarea rows={6} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <Field label="Responsibilities" hint="One per line"><textarea rows={8} value={f.responsibilities} onChange={(e) => setF({ ...f, responsibilities: e.target.value })} /></Field>
      <Field label="Technologies" hint="Separated by commas"><textarea required rows={3} value={f.technologies} onChange={(e) => setF({ ...f, technologies: e.target.value })} /></Field>
      <ErrorNote error={save.error} />
      <div className="actions"><button className="primary" disabled={save.isPending}>Save project</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
