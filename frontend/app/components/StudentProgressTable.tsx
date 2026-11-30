import { REQUIRED_CONTACTS } from '../lib/contacts';
import type { AvanceAlumno } from '../lib/dashboard-docente';
import { Table } from './ui';

/** Avance de cada alumno; lo comparten los dashboards de docente y admin. */
export function StudentProgressTable({ students }: { students: AvanceAlumno[] }) {
  return (
    <Table headers={['Alumno', 'Contactos completados']}>
      {students.map((student) => (
        <tr key={student.studentId}>
          <td>{student.name}</td>
          <td>
            {student.completedContacts}/{REQUIRED_CONTACTS}
          </td>
        </tr>
      ))}
    </Table>
  );
}
