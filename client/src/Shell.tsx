import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import type { Role, User } from '@resume/shared';
import { Icon } from './ui.tsx';
import type { IconName } from './ui.tsx';

export const ROLE: Record<Role, string> = { admin: 'Admin', bde: 'BDE', developer: 'Developer' };
export const Brand = () => <><b aria-hidden="true">mt</b>Resume maker</>;

/** The sidebar. On narrow screens the same menu opens as a drawer. */
export function Shell({ user, home, onSignOut, children }: { user: User; home: string; onSignOut: () => void; children: ReactNode }) {
  const { pathname } = useLocation();
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  const links: [name: string, to: string, icon: IconName, parts: string[]][] = user.role === 'developer'
    ? [['My profile', home, 'people', ['/developers']]]
    : [['Home', '/home', 'home', ['/home']], ['Requests', '/requests', 'request', ['/requests', '/resumes']], ['Knowledge base', '/developers', 'people', ['/developers']],
      ...(user.role === 'admin' ? [['Accounts', '/accounts', 'key', ['/accounts']] as [string, string, IconName, string[]]] : [])];
  const menu = (inDrawer: boolean) => (
    <div className="menu">
      <Link className="brand" to={home} onClick={close}><Brand /></Link>
      {inDrawer && <button className="plain" onClick={close}><Icon name="close" />Close menu</button>}
      <nav aria-label="Main">{links.map(([name, to, icon, parts]) => (
        <Link key={to} to={to} onClick={close} aria-current={parts.some((p) => pathname.startsWith(p)) ? 'page' : undefined}><Icon name={icon} />{name}</Link>
      ))}</nav>
      <div className="who"><strong>{user.name}</strong>{user.name !== ROLE[user.role] && <span>{ROLE[user.role]}</span>}<button className="link" onClick={onSignOut}>Sign out</button></div>
    </div>
  );
  return (
    <div className="app">
      <header className="top"><Link className="brand" to={home}><Brand /></Link><button aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}><Icon name="menu" />Menu</button></header>
      <aside className="side">{menu(false)}</aside>
      <dialog className="drawer" ref={drawer} aria-label="Menu" onClick={(e) => e.target === e.currentTarget && close()}>{menu(true)}</dialog>
      {children}
    </div>
  );
}
