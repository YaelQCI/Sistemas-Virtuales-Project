'use client';

import { FormEvent, useState } from 'react';
import { Button, ErrorMessage, Input, Select, TextArea } from '../../components/ui';
import { apiRequest } from '../../lib/api';
import { DURATION_TOO_LONG, MAX_DURATION_MINUTES, Tutoria } from '../../lib/tutorias';

type Props = {
  /** Sin tutoría, el formulario registra una nueva. */
  tutoria?: Tutoria;
  /** Contactos que se pueden elegir. */
  contacts: number[];
  periodId: string;
  studentId: string;
  onSaved: () => void;
  onCancel: () => void;
};

export function TutoriaForm({ tutoria, contacts, periodId, studentId, onSaved, onCancel }: Props) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = {
      contactNumber: Number(form.get('contactNumber')),
      date: String(form.get('date')),
      topic: String(form.get('topic')).trim(),
      durationMinutes: Number(form.get('durationMinutes')),
      summary: String(form.get('summary')).trim(),
    };
    setError('');
    setSaving(true);
    const result = tutoria
      ? await apiRequest(`/tutorias/${tutoria.id}`, { method: 'PATCH', body: fields })
      : await apiRequest('/tutorias', { method: 'POST', body: { periodId, studentId, ...fields } });
    setSaving(false);
    if (result.ok) onSaved();
    else setError(result.message);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Input label="Fecha" type="date" name="date" defaultValue={tutoria?.date} required />
      <Select label="Contacto" name="contactNumber" defaultValue={tutoria?.contactNumber ?? contacts[0]}>
        {contacts.map((contact) => (
          <option key={contact} value={contact}>
            Contacto {contact}
          </option>
        ))}
      </Select>
      <Input label="Tema" name="topic" defaultValue={tutoria?.topic} maxLength={200} required />
      <Input
        label="Duración (minutos)"
        type="number"
        name="durationMinutes"
        min={1}
        max={MAX_DURATION_MINUTES}
        step={1}
        defaultValue={tutoria?.durationMinutes}
        // El aviso del navegador saldría en su idioma; el límite se explica en español.
        onInvalid={(e) => {
          const input = e.currentTarget;
          input.setCustomValidity(input.validity.rangeOverflow ? DURATION_TOO_LONG : '');
        }}
        onInput={(e) => e.currentTarget.setCustomValidity('')}
        required
      />
      <TextArea label="Resumen" name="summary" defaultValue={tutoria?.summary} required />
      <ErrorMessage>{error}</ErrorMessage>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar'}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
