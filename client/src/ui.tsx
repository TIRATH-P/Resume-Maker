import type { ReactNode } from 'react';

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{hint && <small>{hint}</small>}{children}</label>
);

export const ErrorNote = ({ error }: { error: Error | null }) => (error ? <p className="error" role="alert">{error.message}</p> : null);

export const toLines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
export const toItems = (s: string) => s.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
