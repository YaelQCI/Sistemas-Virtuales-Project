'use client';

import { FormEvent, useState } from 'react';
import { Button, Card, ErrorMessage, Input, Loading, PageTitle, SuccessMessage } from '../../components/ui';
import { apiRequest } from '../../lib/api';
import { StudentProfile, StudentProfileInput } from '../../lib/perfil';
import { useApiData } from '../../lib/useApiData';

const SIN_DATO = 'Sin registrar';

export default function ProfilePage() {
  const { data, error, loading } = useApiData<StudentProfile>('/student-profile');

  return (
    <>
      <PageTitle>Mi perfil educativo</PageTitle>
      <ErrorMessage>{error}</ErrorMessage>
      {loading && <Loading />}
      {data && <ProfileEditor initial={data} />}
    </>
  );
}

function ProfileEditor({ initial }: { initial: StudentProfile }) {
  const [profile, setProfile] = useState(initial);
  const [matricula, setMatricula] = useState(initial.matricula ?? '');
  const [carrera, setCarrera] = useState(initial.carrera ?? '');
  const [semestre, setSemestre] = useState(initial.semestre?.toString() ?? '');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSending(true);
    const body: StudentProfileInput = { matricula, carrera, semestre: Number(semestre) };
    const result = await apiRequest<StudentProfile>('/student-profile', { method: 'PUT', body });
    setSending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setProfile(result.data);
    setMatricula(result.data.matricula ?? '');
    setCarrera(result.data.carrera ?? '');
    setSemestre(result.data.semestre?.toString() ?? '');
    setMessage('Perfil guardado correctamente.');
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 md:items-start">
      <Card title="Datos registrados">
        <dl className="space-y-3">
          {[
            ['Matrícula', profile.matricula],
            ['Carrera', profile.carrera],
            ['Semestre', profile.semestre],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-slate-500">{label}</dt>
              <dd className="break-words text-slate-900">{value ?? SIN_DATO}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Editar datos">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Matrícula"
            type="text"
            name="matricula"
            maxLength={20}
            value={matricula}
            onChange={(e) => setMatricula(e.target.value)}
            required
          />
          <Input
            label="Carrera"
            type="text"
            name="carrera"
            maxLength={150}
            value={carrera}
            onChange={(e) => setCarrera(e.target.value)}
            required
          />
          <Input
            label="Semestre"
            type="number"
            name="semestre"
            min={1}
            max={12}
            step={1}
            value={semestre}
            onChange={(e) => setSemestre(e.target.value)}
            required
          />
          <ErrorMessage>{error}</ErrorMessage>
          <SuccessMessage>{message}</SuccessMessage>
          <Button type="submit" disabled={sending} className="w-full sm:w-auto">
            {sending ? 'Guardando…' : 'Guardar perfil'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
