'use client';

import { FormEvent, useState } from 'react';
import { Button, Card, ErrorMessage, Input, Loading, PageTitle, SuccessMessage } from '../../components/ui';
import { apiRequest } from '../../lib/api';
import { StudentProfile, StudentProfileInput } from '../../lib/perfil';
import { useApiData } from '../../lib/useApiData';
import { useSubmit } from '../../lib/useSubmit';

const SIN_DATO = 'Sin registrar';

/** Valores de los campos del formulario para un perfil guardado. */
const toForm = ({ matricula, carrera, semestre }: StudentProfile) => ({
  matricula: matricula ?? '',
  carrera: carrera ?? '',
  semestre: semestre?.toString() ?? '',
});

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
  const [form, setForm] = useState(() => toForm(initial));
  const { error, message, sending, submit } = useSubmit();

  const change = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body: StudentProfileInput = { ...form, semestre: Number(form.semestre) };
    const result = await submit(
      () => apiRequest<StudentProfile>('/student-profile', { method: 'PUT', body }),
      () => 'Perfil guardado correctamente.',
    );
    if (!result.ok) return;
    setProfile(result.data);
    setForm(toForm(result.data));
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
            value={form.matricula}
            onChange={(e) => change({ matricula: e.target.value })}
            required
          />
          <Input
            label="Carrera"
            type="text"
            name="carrera"
            maxLength={150}
            value={form.carrera}
            onChange={(e) => change({ carrera: e.target.value })}
            required
          />
          <Input
            label="Semestre"
            type="number"
            name="semestre"
            min={1}
            max={12}
            step={1}
            value={form.semestre}
            onChange={(e) => change({ semestre: e.target.value })}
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
