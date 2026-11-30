import type { Role } from './roles';

export type Account = { id: string; email: string; name: string; role: Role; active: boolean };

export type NewAccount = { email: string; name: string; role: Role; password: string };
