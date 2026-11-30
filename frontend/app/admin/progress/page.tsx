'use client';

import { PeriodSelect } from '../../components/PeriodSelect';
import { Stat } from '../../components/Stat';
import { StudentProgressTable } from '../../components/StudentProgressTable';
import { Card, EmptyState, ErrorMessage, Loading, PageTitle } from '../../components/ui';
import type { AdminDashboard } from '../../lib/dashboard-admin';
import { usePeriodSelection } from '../../lib/periods';
import { useApiData } from '../../lib/useApiData';

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es');

export default function ProgressPage() {
  const selection = usePeriodSelection();
  const {
    data: dashboard,
    error,
    loading,
  } = useApiData<AdminDashboard>(selection.periodId ? `/dashboards/admin?periodId=${selection.periodId}` : null);

  return (
    <>
      <PageTitle>Avance</PageTitle>

      <Card>
        <PeriodSelect selection={selection} />
      </Card>

      <ErrorMessage>{error}</ErrorMessage>
      {loading && <Loading />}

      {dashboard && (
        <>
          <Card title="Alumnos por contactos completados">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {dashboard.distribution.map(({ completedContacts, students }) => (
                <Stat
                  key={completedContacts}
                  label={completedContacts === 1 ? '1 contacto' : `${completedContacts} contactos`}
                  value={students}
                />
              ))}
            </dl>
          </Card>

          <h2 className="text-lg font-semibold text-slate-900">Avance por docente</h2>
          {dashboard.teachers.length === 0 ? (
            <EmptyState>No hay alumnos asignados en este periodo.</EmptyState>
          ) : (
            [...dashboard.teachers].sort(byName).map((teacher) => (
              <Card key={teacher.teacherId} title={teacher.name}>
                <StudentProgressTable students={[...teacher.students].sort(byName)} />
              </Card>
            ))
          )}
        </>
      )}
    </>
  );
}
