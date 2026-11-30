'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { CurrentUser, ROLES, Role } from '../lib/roles';
import { clearSession } from '../lib/session';
import { useCurrentSession } from '../lib/useCurrentSession';
import { Button, ErrorMessage, Loading } from './ui';

const CurrentUserContext = createContext<CurrentUser | null>(null);

/** Usuario con sesión iniciada; solo disponible dentro de las pantallas de un rol. */
export function useCurrentUser(): CurrentUser {
  const user = useContext(CurrentUserContext);
  if (!user) throw new Error('useCurrentUser debe usarse dentro de AppShell');
  return user;
}

/**
 * Marco de las pantallas de un rol: encabezado, menú y cierre de sesión. El
 * contenido solo se muestra si hay sesión y pertenece a ese rol.
 */
export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, error, signedOut, retry } = useCurrentSession();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (signedOut) router.replace('/login');
    else if (user && user.role !== role) router.replace(ROLES[user.role].home);
  }, [signedOut, user, role, router]);

  if (error) {
    return (
      <main className="mx-auto max-w-md space-y-3 p-4">
        <ErrorMessage>{error}</ErrorMessage>
        <div className="flex gap-2">
          <Button onClick={retry}>Reintentar</Button>
          <Button variant="secondary" onClick={clearSession}>
            Cerrar sesión
          </Button>
        </div>
      </main>
    );
  }

  if (!user || user.role !== role) {
    return (
      <main className="p-4">
        <Loading />
      </main>
    );
  }

  const { home, label, menu } = ROLES[role];
  const links = [{ href: home, label: 'Inicio' }, ...menu];

  return (
    <CurrentUserContext.Provider value={user}>
      <header className="border-b-4 border-orangeupslp bg-blueupslp">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-3">
          <div>
            <p className="font-semibold text-white">Tutorías UPSLP</p>
            <p className="text-xs text-slate-300">
              {user.name} · {label}
            </p>
          </div>
          <Button
            variant="secondary"
            className="sm:hidden"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            Menú
          </Button>
          <nav
            id="main-menu"
            aria-label="Menú principal"
            className={`${menuOpen ? 'flex' : 'hidden'} mt-3 w-full flex-col gap-1 sm:mt-0 sm:flex sm:w-auto sm:flex-row sm:flex-wrap sm:items-center`}
          >
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname === link.href ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
                className="rounded-md px-3 py-2 text-sm text-white hover:bg-blueA aria-[current=page]:bg-blueA aria-[current=page]:font-medium aria-[current=page]:text-orangeupslp-light"
              >
                {link.label}
              </Link>
            ))}
            <Button variant="secondary" onClick={clearSession}>
              Cerrar sesión
            </Button>
          </nav>
        </div>
      </header>
      {/* La llave reinicia las pantallas si en otra pestaña entra otra cuenta. */}
      <main key={user.id} className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        {children}
      </main>
    </CurrentUserContext.Provider>
  );
}
