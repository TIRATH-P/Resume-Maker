import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Availability, Developer } from '@resume/shared';
import { api } from './api.ts';
import { ErrorNote } from './ui.tsx';

const LABEL: Record<Availability, string> = { bench: 'On the bench', on_project: 'On a project' };

export const AvailabilityTag = ({ value }: { value: Availability | null }) => <span className={`tag ${value ?? 'unset'}`}>{value ? LABEL[value] : 'Availability not set'}</span>;

export function AvailabilitySwitch({ id, name, value }: { id: string; name: string; value: Availability | null }) {
  const client = useQueryClient();
  const set = useMutation({
    mutationFn: (availability: Availability) => api<Developer>(`/developers/${id}/availability`, 'PUT', { availability }),
    onSuccess: () => Promise.all([['developer', id], ['developers'], ['matches']].map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
  return (
    <div>
      <div className="switch" role="group" aria-label={`Availability of ${name}`}>
        {(['bench', 'on_project'] as const).map((a) => <button key={a} type="button" aria-pressed={value === a} disabled={set.isPending} onClick={() => value !== a && set.mutate(a)}>{LABEL[a]}</button>)}
      </div>
      <ErrorNote error={set.error} />
    </div>
  );
}
