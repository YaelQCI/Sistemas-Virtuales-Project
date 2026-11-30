'use client';

import { useState } from 'react';
import { PeriodSelect } from '../../components/PeriodSelect';
import { Card, EmptyState, ErrorMessage, Loading, PageTitle, Select } from '../../components/ui';
import { usePeriodSelection } from '../../lib/periods';
import { TeacherStudent } from '../../lib/tutorias';
import { useApiData } from '../../lib/useApiData';
import { StudentTutorias } from './StudentTutorias';

export default function TutoriasPage() {
  const selection = usePeriodSelection();
  const { period, periodId } = selection;
  const {
    data: students,
    error,
    loading,
  } = useApiData<TeacherStudent[]>(periodId ? `/tutorias/students?periodId=${periodId}` : null);
  const [chosenId, setChosenId] = useState('');
  // Si el alumno elegido no está asignado en el periodo que se consulta, no hay selección.
  const studentId = students?.some((student) => student.studentId === chosenId) ? chosenId : '';

  return (
    <>
      <PageTitle>Tutorías</PageTitle>

      <Card>
        <div className="space-y-3">
          <PeriodSelect selection={selection} />
          <ErrorMessage>{error}</ErrorMessage>
          {loading && <Loading />}
          {students?.length === 0 && <EmptyState>No tiene alumnos asignados en este periodo.</EmptyState>}
          {students && students.length > 0 && (
            <Select label="Alumno" name="studentId" value={studentId} onChange={(e) => setChosenId(e.target.value)}>
              <option value="">Seleccione un alumno</option>
              {students.map((student) => (
                <option key={student.studentId} value={student.studentId}>
                  {student.name}
                </option>
              ))}
            </Select>
          )}
        </div>
      </Card>

      {period && studentId && (
        <StudentTutorias
          key={`${period.id}:${studentId}`}
          periodId={period.id}
          studentId={studentId}
          periodOpen={period.status === 'abierto'}
        />
      )}
    </>
  );
}
