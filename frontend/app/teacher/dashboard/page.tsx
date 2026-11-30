'use client';

import { PeriodSelect } from '../../components/PeriodSelect';
import { Stat } from '../../components/Stat';
import { StudentProgressTable } from '../../components/StudentProgressTable';
import { Card, EmptyState, ErrorMessage, Loading, PageTitle, Table } from '../../components/ui';
import { DashboardDocente } from '../../lib/dashboard-docente';
import { usePeriodSelection } from '../../lib/periods';
import { useApiData } from '../../lib/useApiData';

/** "2026-09" se muestra como "septiembre de 2026". */
function monthName(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString('es-MX', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function TeacherDashboardPage() {
  const selection = usePeriodSelection();
  const {
    data: dashboard,
    error,
    loading,
  } = useApiData<DashboardDocente>(selection.periodId ? `/dashboards/docente?periodId=${selection.periodId}` : null);

  return (
    <>
      <PageTitle>Dashboard del docente</PageTitle>

      <Card>
        <PeriodSelect selection={selection} />
      </Card>

      <ErrorMessage>{error}</ErrorMessage>
      {loading && <Loading />}

      {dashboard && (
        <>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Stat label="Horas totales de tutoría" value={dashboard.totalHours} />
            <Stat label="Promedio de horas por alumno" value={dashboard.averageHoursPerStudent} />
          </dl>

          <Card title="Avance de mis alumnos">
            {dashboard.students.length === 0 ? (
              <EmptyState>No tiene alumnos asignados en este periodo.</EmptyState>
            ) : (
              <StudentProgressTable students={dashboard.students} />
            )}
          </Card>

          <Card title="Alumnos sin tutorías">
            {dashboard.students.length === 0 ? (
              <EmptyState>No tiene alumnos asignados en este periodo.</EmptyState>
            ) : dashboard.studentsWithoutTutorias.length === 0 ? (
              <EmptyState>Todos sus alumnos tienen al menos una tutoría.</EmptyState>
            ) : (
              <ul className="list-disc pl-5 text-sm">
                {dashboard.studentsWithoutTutorias.map((student) => (
                  <li key={student.studentId}>{student.name}</li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Tutorías por mes">
            {dashboard.tutoriasPorMes.length === 0 ? (
              <EmptyState>No hay tutorías registradas en este periodo.</EmptyState>
            ) : (
              <Table headers={['Mes', 'Tutorías']}>
                {dashboard.tutoriasPorMes.map(({ month, count }) => (
                  <tr key={month}>
                    <td>{monthName(month)}</td>
                    <td>{count}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </>
      )}
    </>
  );
}
