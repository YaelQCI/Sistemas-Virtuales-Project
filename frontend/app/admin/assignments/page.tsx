'use client';

import { FormEvent, useState } from 'react';
import { PeriodSelect } from '../../components/PeriodSelect';
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Loading,
  PageTitle,
  Select,
  SuccessMessage,
  Table,
} from '../../components/ui';
import type { Account } from '../../lib/accounts';
import { apiRequest } from '../../lib/api';
import type { Assignment } from '../../lib/assignments';
import { Period, usePeriodSelection } from '../../lib/periods';
import { useApiData } from '../../lib/useApiData';

export default function AssignmentsPage() {
  const selection = usePeriodSelection();
  const { data: accounts, error, loading } = useApiData<Account[]>('/accounts');

  return (
    <>
      <PageTitle>Asignaciones</PageTitle>
      <Card>
        <PeriodSelect selection={selection} />
      </Card>
      <ErrorMessage>{error}</ErrorMessage>
      {loading && <Loading />}
      {selection.period && accounts && (
        // La llave descarta filtros, selecciones y mensajes al cambiar de periodo.
        <PeriodAssignments key={selection.period.id} period={selection.period} accounts={accounts} />
      )}
    </>
  );
}

/** Opciones de un selector de cuentas. El correo distingue a quienes se llaman igual. */
function AccountOptions({ accounts }: { accounts: Account[] }) {
  return accounts.map((account) => (
    <option key={account.id} value={account.id}>
      {account.name} ({account.email}){account.active ? '' : ' - desactivada'}
    </option>
  ));
}

const assignedMessage = ({ studentName, teacherName }: Assignment) =>
  `${teacherName} quedó como docente de ${studentName}.`;

function PeriodAssignments({ period, accounts }: { period: Period; accounts: Account[] }) {
  const open = period.status === 'abierto';
  const students = accounts.filter((account) => account.role === 'alumno');
  const teachers = accounts.filter((account) => account.role === 'docente');
  const activeTeachers = teachers.filter((account) => account.active);

  const [teacherFilter, setTeacherFilter] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const query = new URLSearchParams({ periodId: period.id });
  if (teacherFilter) query.set('teacherId', teacherFilter);
  if (studentFilter) query.set('studentId', studentFilter);
  const { data, error, loading, reload } = useApiData<Assignment[]>(`/assignments?${query}`);

  return (
    <>
      {open ? (
        <NewAssignmentForm
          periodId={period.id}
          students={students.filter((account) => account.active)}
          teachers={activeTeachers}
          onSaved={reload}
        />
      ) : (
        <EmptyState>El periodo está cerrado: las asignaciones solo se pueden consultar.</EmptyState>
      )}
      <Card title="Asignaciones del periodo">
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <Select
            label="Filtrar por docente"
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
          >
            <option value="">Todos los docentes</option>
            <AccountOptions accounts={teachers} />
          </Select>
          <Select
            label="Filtrar por alumno"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
          >
            <option value="">Todos los alumnos</option>
            <AccountOptions accounts={students} />
          </Select>
        </div>
        <ErrorMessage>{error}</ErrorMessage>
        {loading && <Loading />}
        {data && (
          <AssignmentList
            assignments={data}
            teachers={activeTeachers}
            editable={open}
            filtered={Boolean(teacherFilter || studentFilter)}
            onSaved={reload}
          />
        )}
      </Card>
    </>
  );
}

function NewAssignmentForm({
  periodId,
  students,
  teachers,
  onSaved,
}: {
  periodId: string;
  students: Account[];
  teachers: Account[];
  onSaved: () => void;
}) {
  const [studentId, setStudentId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSending(true);
    const result = await apiRequest<Assignment>('/assignments', {
      method: 'POST',
      body: { periodId, studentId, teacherId },
    });
    setSending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    // El docente queda elegido para asignarle varios alumnos seguidos.
    setStudentId('');
    setMessage(assignedMessage(result.data));
    onSaved();
  }

  return (
    <Card title="Nueva asignación">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Alumno" value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
            <option value="">Elija un alumno</option>
            <AccountOptions accounts={students} />
          </Select>
          <Select label="Docente" value={teacherId} onChange={(e) => setTeacherId(e.target.value)} required>
            <option value="">Elija un docente</option>
            <AccountOptions accounts={teachers} />
          </Select>
        </div>
        <ErrorMessage>{error}</ErrorMessage>
        <SuccessMessage>{message}</SuccessMessage>
        <Button type="submit" disabled={sending} className="w-full sm:w-auto">
          {sending ? 'Asignando…' : 'Asignar'}
        </Button>
      </form>
    </Card>
  );
}

function AssignmentList({
  assignments,
  teachers,
  editable,
  filtered,
  onSaved,
}: {
  assignments: Assignment[];
  teachers: Account[];
  editable: boolean;
  filtered: boolean;
  onSaved: () => void;
}) {
  /** Docente elegido en cada fila, por identificador de asignación. */
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function reassign(assignment: Assignment) {
    setError(null);
    setMessage(null);
    setSending(true);
    const result = await apiRequest<Assignment>(`/assignments/${assignment.id}`, {
      method: 'PATCH',
      body: { teacherId: chosen[assignment.id] },
    });
    setSending(false);
    // También tras un error: la asignación pudo cambiar desde otra sesión.
    onSaved();
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setChosen((current) => ({ ...current, [assignment.id]: '' }));
    setMessage(assignedMessage(result.data));
  }

  return (
    <div className="space-y-3">
      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{message}</SuccessMessage>
      {assignments.length === 0 ? (
        <EmptyState>
          {filtered ? 'Ninguna asignación coincide con el filtro.' : 'No hay asignaciones en este periodo.'}
        </EmptyState>
      ) : (
        <Table headers={editable ? ['Alumno', 'Docente', 'Reasignar'] : ['Alumno', 'Docente']}>
          {assignments.map((assignment) => (
            <tr key={assignment.id}>
              <td>{assignment.studentName}</td>
              <td>{assignment.teacherName}</td>
              {editable && (
                <td>
                  <div className="flex min-w-64 items-end gap-2">
                    <div className="flex-1">
                      <Select
                        label="Nuevo docente"
                        aria-label={`Nuevo docente de ${assignment.studentName}`}
                        value={chosen[assignment.id] ?? ''}
                        onChange={(e) => setChosen({ ...chosen, [assignment.id]: e.target.value })}
                      >
                        <option value="">Elija un docente</option>
                        <AccountOptions
                          accounts={teachers.filter((teacher) => teacher.id !== assignment.teacherId)}
                        />
                      </Select>
                    </div>
                    <Button
                      variant="secondary"
                      aria-label={`Reasignar a ${assignment.studentName}`}
                      disabled={sending || !chosen[assignment.id]}
                      onClick={() => reassign(assignment)}
                    >
                      Reasignar
                    </Button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
