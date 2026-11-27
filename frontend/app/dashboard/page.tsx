'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { DashboardDocente, fetchTeacherDashboard } from '../lib/dashboard-docente';
import { REQUIRED_CONTACTS } from '../lib/contacts';

export default function DashboardDocentePage() {
  const [periodId, setPeriodId] = useState('');
  const [dashboard, setDashboard] = useState<DashboardDocente | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const result = await fetchTeacherDashboard(periodId.trim());
    setLoading(false);
    if (result.ok) {
      setDashboard(result.dashboard);
    } else {
      setDashboard(null);
      setError(result.message);
    }
  }

  return (
    <main>
      <h1>Dashboard del docente</h1>

      <form onSubmit={handleSubmit}>
        <label>
          Identificador del periodo
          <input
            type="text"
            name="periodId"
            value={periodId}
            onChange={(e) => setPeriodId(e.target.value)}
            required
          />
        </label>
        <button type="submit" disabled={loading}>
          {loading ? 'Consultando…' : 'Ver avance'}
        </button>
      </form>

      {error && <p role="alert">{error}</p>}
      {error === 'Inicie sesión para ver su dashboard' && (
        <p>
          <Link href="/login">Ir a inicio de sesión</Link>
        </p>
      )}

      {dashboard && (
        <>
          <section aria-label="Avance de alumnos">
            <h2>Avance de mis alumnos</h2>
            {dashboard.students.length === 0 ? (
              <p>No tiene alumnos asignados en este periodo.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Alumno</th>
                    <th scope="col">Contactos completados</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.students.map((alumno) => (
                    <tr key={alumno.studentId}>
                      <td>{alumno.name}</td>
                      <td>{alumno.completedContacts}/{REQUIRED_CONTACTS}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-label="Tutorías por mes">
            <h2>Tutorías por mes</h2>
            {dashboard.tutoriasPorMes.length === 0 ? (
              <p>No hay tutorías registradas en este periodo.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Mes</th>
                    <th scope="col">Tutorías</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.tutoriasPorMes.map((mes) => (
                    <tr key={mes.month}>
                      <td>{mes.month}</td>
                      <td>{mes.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-label="Horas de tutoría">
            <h2>Horas de tutoría</h2>
            <p>Total de horas: {dashboard.totalHours}</p>
            <p>Promedio por alumno: {dashboard.averageHoursPerStudent}</p>
          </section>

          <section aria-label="Alumnos sin tutorías">
            <h2>Alumnos sin tutorías</h2>
            {dashboard.studentsWithoutTutorias.length === 0 ? (
              <p>Todos sus alumnos tienen al menos una tutoría.</p>
            ) : (
              <ul>
                {dashboard.studentsWithoutTutorias.map((alumno) => (
                  <li key={alumno.studentId}>{alumno.name}</li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
