import type { ReactNode } from 'react';

export const metadata = {
  title: 'Sistema de administración de tutorías',
  description: 'Seguimiento de tutorías de la Universidad Politécnica de San Luis Potosí',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
