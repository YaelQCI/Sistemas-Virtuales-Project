'use client';

import Link from 'next/link';
import { ROLES } from '../lib/roles';
import { useCurrentUser } from './AppShell';
import { PageTitle } from './ui';

/** Inicio de un rol: saludo y accesos a las opciones de su menú. */
export function RoleHome() {
  const user = useCurrentUser();

  return (
    <>
      <PageTitle>Hola, {user.name}</PageTitle>
      <ul className="grid gap-3 sm:grid-cols-2">
        {ROLES[user.role].menu.map((option) => (
          <li key={option.href}>
            <Link
              href={option.href}
              className="block h-full rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-700"
            >
              <span className="font-medium text-blue-900">{option.label}</span>
              <span className="block text-sm text-slate-600">{option.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
