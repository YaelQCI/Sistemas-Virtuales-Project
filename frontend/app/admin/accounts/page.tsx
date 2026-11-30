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
  Select,
  SuccessMessage,
  Table,
} from '../../components/ui';
import { Account, NewAccount } from '../../lib/accounts';
import { apiRequest } from '../../lib/api';
import { ROLES, Role } from '../../lib/roles';
import { useApiData } from '../../lib/useApiData';

export default function AccountsPage() {
  const { data, error, loading, reload } = useApiData<Account[]>('/accounts');

  return (
    <>
      <PageTitle>Cuentas</PageTitle>
      <NewAccountForm onCreated={reload} />
      <Card title="Cuentas registradas">
        <ErrorMessage>{error}</ErrorMessage>
        {loading && <Loading />}
        {data && <AccountList accounts={data} onChanged={reload} />}
      </Card>
    </>
  );
}

const EMPTY_ACCOUNT: NewAccount = { email: '', name: '', role: 'alumno', password: '' };

function NewAccountForm({ onCreated }: { onCreated: () => void }) {
  const [account, setAccount] = useState(EMPTY_ACCOUNT);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const change = (changes: Partial<NewAccount>) => setAccount((current) => ({ ...current, ...changes }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSending(true);
    const result = await apiRequest<Account>('/accounts', { method: 'POST', body: account });
    setSending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setAccount(EMPTY_ACCOUNT);
    setMessage(`Cuenta creada: ${result.data.email}`);
    onCreated();
  }

  return (
    <Card title="Nueva cuenta">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Nombre"
            type="text"
            name="name"
            autoComplete="off"
            maxLength={255}
            value={account.name}
            onChange={(e) => change({ name: e.target.value })}
            required
          />
          <Input
            label="Correo"
            type="email"
            name="email"
            autoComplete="off"
            maxLength={255}
            value={account.email}
            onChange={(e) => change({ email: e.target.value })}
            required
          />
          <Select
            label="Rol"
            name="role"
            value={account.role}
            onChange={(e) => change({ role: e.target.value as Role })}
          >
            {Object.entries(ROLES).map(([role, { label }]) => (
              <option key={role} value={role}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            label="Contraseña inicial (mínimo 8 caracteres)"
            type="password"
            name="password"
            autoComplete="new-password"
            minLength={8}
            value={account.password}
            onChange={(e) => change({ password: e.target.value })}
            required
          />
        </div>
        <ErrorMessage>{error}</ErrorMessage>
        <SuccessMessage>{message}</SuccessMessage>
        <Button type="submit" disabled={sending} className="w-full sm:w-auto">
          {sending ? 'Creando…' : 'Crear cuenta'}
        </Button>
      </form>
    </Card>
  );
}

function AccountList({ accounts, onChanged }: { accounts: Account[]; onChanged: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);

  async function deactivate(account: Account) {
    if (!window.confirm(`¿Desactivar la cuenta de ${account.name}? No podrá iniciar sesión.`)) return;
    setError(null);
    setMessage(null);
    setSendingId(account.id);
    const result = await apiRequest<Account>(`/accounts/${account.id}/deactivate`, { method: 'PATCH' });
    setSendingId(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage(`Cuenta desactivada: ${result.data.email}`);
    onChanged();
  }

  if (accounts.length === 0) return <EmptyState>No hay cuentas registradas.</EmptyState>;

  return (
    <div className="space-y-3">
      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{message}</SuccessMessage>
      <Table headers={['Nombre', 'Correo', 'Rol', 'Estado', 'Acciones']}>
        {accounts.map((account) => (
          <tr key={account.id}>
            <td>{account.name}</td>
            <td>{account.email}</td>
            <td>{ROLES[account.role].label}</td>
            <td>{account.active ? 'Activa' : 'Desactivada'}</td>
            <td>
              {account.active && (
                <Button
                  variant="danger"
                  aria-label={`Desactivar la cuenta de ${account.name}`}
                  disabled={sendingId !== null}
                  onClick={() => deactivate(account)}
                >
                  Desactivar
                </Button>
              )}
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
