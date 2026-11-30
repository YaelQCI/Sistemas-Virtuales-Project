import { Card, EmptyState, PageTitle } from './ui';

/** Marcador de una opción del menú cuya pantalla todavía no se construye. */
export function ComingSoon({ title }: { title: string }) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <Card>
        <EmptyState>Esta pantalla estará disponible próximamente.</EmptyState>
      </Card>
    </>
  );
}
