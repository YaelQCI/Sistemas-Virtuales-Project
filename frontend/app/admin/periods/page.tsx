'use client';

import { FormEvent, useState } from 'react';
import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Input,
  Loading,
  PageTitle,
  SuccessMessage,
  Table,
} from '../../components/ui';
import { apiRequest } from '../../lib/api';
import type { Period } from '../../lib/periods';
import { useApiData } from '../../lib/useApiData';

type Feedback = { ok: boolean; message: string };

export default function PeriodsPage() {
  const { data: periods, error, loading, reload } = useApiData<Period[]>('/periods');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(path: string, body: object | undefined, success: string): Promise<boolean> {
    setBusy(true);
    setFeedback(null);
    const result = await apiRequest<Period>(path, { method: 'POST', body });
    setBusy(false);
    setFeedback(result.ok ? { ok: true, message: success } : { ok: false, message: result.message });
    // También tras un error: la lista pudo cambiar desde otra sesión.
    reload();
    return result.ok;
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const created = await send('/periods', Object.fromEntries(new FormData(form)), 'Periodo creado.');
    if (created) form.reset();
  }

  function handleClose(period: Period) {
    if (!window.confirm(`¿Cerrar el periodo ${period.name}? No se puede volver a abrir.`)) return;
    send(`/periods/${period.id}/close`, undefined, `Periodo ${period.name} cerrado.`);
  }

  return (
    <>
      <PageTitle>Periodos</PageTitle>

      {feedback &&
        (feedback.ok ? (
          <SuccessMessage>{feedback.message}</SuccessMessage>
        ) : (
          <ErrorMessage>{feedback.message}</ErrorMessage>
        ))}

      <Card title="Nuevo periodo">
        <form onSubmit={handleCreate} className="space-y-3">
          <p className="text-sm text-slate-500">Solo puede haber un periodo abierto a la vez.</p>
          <Input label="Nombre" name="name" maxLength={100} required />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Fecha de inicio" name="startDate" type="date" required />
            <Input label="Fecha de fin" name="endDate" type="date" required />
          </div>
          <Button type="submit" disabled={busy}>
            Crear periodo
          </Button>
        </form>
      </Card>

      <Card title="Periodos registrados">
        <ErrorMessage>{error}</ErrorMessage>
        {loading && <Loading />}
        {periods &&
          (periods.length === 0 ? (
            <EmptyState>Todavía no hay periodos registrados.</EmptyState>
          ) : (
            <Table headers={['Nombre', 'Inicio', 'Fin', 'Estado', 'Acciones']}>
              {periods.map((period) => (
                <tr key={period.id}>
                  <td>{period.name}</td>
                  <td className="whitespace-nowrap">{period.startDate}</td>
                  <td className="whitespace-nowrap">{period.endDate}</td>
                  <td>{period.status === 'abierto' ? 'Abierto' : 'Cerrado'}</td>
                  <td>
                    {period.status === 'abierto' && (
                      <Button variant="danger" onClick={() => handleClose(period)} disabled={busy}>
                        Cerrar
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          ))}
      </Card>
    </>
  );
}
