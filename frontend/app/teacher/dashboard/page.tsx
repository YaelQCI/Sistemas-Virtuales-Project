'use client';

import { FormEvent, useState } from 'react';
import { Button, Card, EmptyState, ErrorMessage, Input, Loading, PageTitle, Table } from '../../components/ui';
import { REQUIRED_CONTACTS } from '../../lib/contacts';
import { DashboardDocente } from '../../lib/dashboard-docente';
import { useApiData } from '../../lib/useApiData';

export default function TeacherDashboardPage() {
  const [periodInput, setPeriodInput] = useState('');
  const [periodId, setPeriodId] = useState('');
  const {
    data: dashboard,
    error,
    loading,
    reload,
  } = useApiData<DashboardDocente>(periodId ? `/dashboards/docente?periodId=${encodeURIComponent(periodId)}` : null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = periodInput.trim();
    if (next === periodId) reload();
    else setPeriodId(next);
  }

  return (
    <>
      <PageTitle>Dashboard del docente</PageTitle>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            label="Identificador del periodo"
            type="text"
            name="periodId"
            value={periodInput}
            onChange={(e) => setPeriodInput(e.target.value)}
            required
          />
          <Button type="submit" disabled={loading}>
            {loading ? 'Consultando…' : 'Ver avance'}
          </Button>
        </form>
      </Card>

      <ErrorMessage>{error}</ErrorMessage>
      {loading && <Loading />}

      {dashboard && (
        <>
          <Card title="Avance de mis alumnos">
            {dashboard.students.length === 0 ? (
              <EmptyState>No tiene alumnos asignados en este periodo.</EmptyState>
            ) : (
              <Table headers={['Alumno', 'Contactos completados']}>
                {dashboard.students.map((alumno) => (
                  <tr key={alumno.studentId}>
                    <td>{alumno.name}</td>
                    <td>
                      {alumno.completedContacts}/{REQUIRED_CONTACTS}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <Card title="Tutorías por mes">
            {dashboard.tutoriasPorMes.length === 0 ? (
              <EmptyState>No hay tutorías registradas en este periodo.</EmptyState>
            ) : (
              <Table headers={['Mes', 'Tutorías']}>
                {dashboard.tutoriasPorMes.map((mes) => (
                  <tr key={mes.month}>
                    <td>{mes.month}</td>
                    <td>{mes.count}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <Card title="Horas de tutoría">
            <p>Total de horas: {dashboard.totalHours}</p>
            <p>Promedio por alumno: {dashboard.averageHoursPerStudent}</p>
          </Card>

          <Card title="Alumnos sin tutorías">
            {dashboard.studentsWithoutTutorias.length === 0 ? (
              <EmptyState>Todos sus alumnos tienen al menos una tutoría.</EmptyState>
            ) : (
              <ul className="list-disc pl-5">
                {dashboard.studentsWithoutTutorias.map((alumno) => (
                  <li key={alumno.studentId}>{alumno.name}</li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
