import type { ReactNode } from 'react';
import { AppShell } from '../components/AppShell';

export default function TeacherLayout({ children }: { children: ReactNode }) {
  return <AppShell role="docente">{children}</AppShell>;
}
