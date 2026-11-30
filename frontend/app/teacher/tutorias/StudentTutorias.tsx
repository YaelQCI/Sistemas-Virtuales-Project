'use client';

import { useState } from 'react';
import { Button, Card, EmptyState, ErrorMessage, Loading, SuccessMessage } from '../../components/ui';
import { REQUIRED_CONTACTS } from '../../lib/contacts';
import { Tutoria } from '../../lib/tutorias';
import { useApiData } from '../../lib/useApiData';
import { TutoriaForm } from './TutoriaForm';
import { TutoriaPdf } from './TutoriaPdf';

const CONTACT_NUMBERS = Array.from({ length: REQUIRED_CONTACTS }, (_, index) => index + 1);

type Props = { periodId: string; studentId: string; periodOpen: boolean };

/** Tutorías de un alumno en un periodo, con registro, edición y PDF. */
export function StudentTutorias({ periodId, studentId, periodOpen }: Props) {
  const {
    data: tutorias,
    error,
    reload,
  } = useApiData<Tutoria[]>(`/tutorias?periodId=${periodId}&studentId=${studentId}`);
  /** Id de la tutoría en edición, 'new' al registrar, o null sin formulario abierto. */
  const [editing, setEditing] = useState<string | null>(null);
  const [success, setSuccess] = useState('');

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!tutorias) return <Loading />;

  const freeContacts = CONTACT_NUMBERS.filter((n) => !tutorias.some((t) => t.contactNumber === n));

  function open(target: string) {
    setSuccess('');
    setEditing(target);
  }

  function saved(message: string) {
    setEditing(null);
    setSuccess(message);
    reload();
  }

  return (
    <>
      <SuccessMessage>{success}</SuccessMessage>

      {!periodOpen && <EmptyState>El periodo está cerrado: las tutorías son de solo lectura.</EmptyState>}
      {tutorias.length === 0 && <EmptyState>El alumno no tiene tutorías en este periodo.</EmptyState>}

      {tutorias.map((tutoria) => (
        <Card key={tutoria.id} title={`Contacto ${tutoria.contactNumber}`}>
          {editing === tutoria.id ? (
            <TutoriaForm
              tutoria={tutoria}
              contacts={CONTACT_NUMBERS.filter((n) => n === tutoria.contactNumber || freeContacts.includes(n))}
              periodId={periodId}
              studentId={studentId}
              onSaved={() => saved('Tutoría actualizada.')}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <div className="space-y-2 text-sm">
              <p className="text-slate-600">
                {tutoria.date} · {tutoria.durationMinutes} min · Registrada por {tutoria.teacherName}
              </p>
              <p className="font-medium break-words text-slate-900">{tutoria.topic}</p>
              <p className="break-words whitespace-pre-wrap">{tutoria.summary}</p>
              <TutoriaPdf tutoria={tutoria} onUploaded={reload} />
              {tutoria.canEdit ? (
                <Button variant="secondary" onClick={() => open(tutoria.id)}>
                  Editar
                </Button>
              ) : (
                <p className="text-slate-500">Solo lectura</p>
              )}
            </div>
          )}
        </Card>
      ))}

      {periodOpen &&
        freeContacts.length > 0 &&
        (editing === 'new' ? (
          <Card title="Registrar tutoría">
            <TutoriaForm
              contacts={freeContacts}
              periodId={periodId}
              studentId={studentId}
              onSaved={() => saved('Tutoría registrada.')}
              onCancel={() => setEditing(null)}
            />
          </Card>
        ) : (
          <Button onClick={() => open('new')}>Registrar tutoría</Button>
        ))}
    </>
  );
}
