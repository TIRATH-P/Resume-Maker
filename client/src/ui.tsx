import { Fragment, useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="field"><span>{label}</span>{hint && <small>{hint}</small>}{children}</label>
);

export const ErrorNote = ({ error }: { error: Error | null }) => (error ? <p className="error" role="alert">{error.message}</p> : null);

export const toLines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
/** A comma inside brackets, as in "AWS (EC2, S3)", does not split. */
export const toItems = (s: string) => s.split(/[,\n](?![^()\n]*\))/).map((x) => x.trim()).filter(Boolean);

const ICONS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  request: 'M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6',
  people: 'M12.500 8a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0M2.500 20c.4-3.600 3-5.500 6.500-5.500s6.100 1.900 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.900c2 .7 3.200 2.500 3.500 5.100',
  key: 'M12.500 15a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0M11.300 11.700L20 3M16 7l3 3',
  menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', check: 'M5 12.500l4.500 4.500L19 7.500', next: 'M9 5l7 7-7 7',
  up: 'M12 20V5M6 11l6-6 6 6', down: 'M12 4v15M6 13l6 6 6-6', upload: 'M12 16V5M7 9l5-5 5 5M4 20h16', download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, size = 20, weight = 1.8 }: { name: IconName; size?: number; weight?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>
);

/** One screen: where you are, its title, a line about it, its main actions, then the content. */
export function Page({ title, here = title, about, trail, actions, children }: { title: string; here?: string; about?: ReactNode; trail?: [name: string, to: string][]; actions?: ReactNode; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} | Resume maker`; }, [title]);
  return (
    <main className="page">
      <div>
        {trail && <nav className="crumb" aria-label="Breadcrumb">{trail.map(([name, to]) => <Fragment key={to}><Link to={to}>{name}</Link><span aria-hidden="true">/</span></Fragment>)}<span aria-current="page">{here}</span></nav>}
        <div className="heading"><div><h1>{title}</h1>{about && <p>{about}</p>}</div>{actions && <div className="actions">{actions}</div>}</div>
      </div>
      {children}
    </main>
  );
}

/** Shown while a screen loads, or when it cannot. */
export const Waiting = ({ error }: { error: Error | null }) => <main className="page">{error ? <ErrorNote error={error} /> : <p role="status">Loading</p>}</main>;

export interface Tab { id: string; label: string; count?: number; panel: ReactNode }

/** The open tab is kept in the address, so a reload or a shared link comes back to it. Hidden panels stay mounted, so unsaved text is kept. */
export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  const [params, setParams] = useSearchParams();
  const base = useId();
  const list = useRef<HTMLDivElement>(null);
  const open = Math.max(0, tabs.findIndex((t) => t.id === params.get('tab')));
  const show = (i: number) => {
    setParams((p) => { p.set('tab', tabs[i]!.id); return p; }, { replace: true, preventScrollReset: true });
    list.current?.querySelectorAll('button')[i]?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: (open + 1) % tabs.length, ArrowLeft: (open + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to);
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label={label} ref={list} onKeyDown={onKeyDown}>
        {tabs.map((t, i) => <button key={t.id} type="button" role="tab" id={`${base}-${t.id}`} aria-controls={`${base}-${t.id}-panel`} aria-selected={i === open} tabIndex={i === open ? 0 : -1} onClick={() => show(i)}>
          {t.label}{Boolean(t.count) && <span>{t.count}</span>}</button>)}
      </div>
      {tabs.map((t, i) => <div key={t.id} className="stack" role="tabpanel" id={`${base}-${t.id}-panel`} aria-labelledby={`${base}-${t.id}`} hidden={i !== open}>{t.panel}</div>)}
    </>
  );
}
