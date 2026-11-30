# Sistema de administración de tutorías

Sistema web para el seguimiento de tutorías de la Universidad Politécnica de San Luis Potosí.
Stack: NestJS + TypeORM + PostgreSQL (`backend/`) y Next.js + React (`frontend/`).

## Requisitos

- Node.js 20.9 o superior
- npm

No se requiere instalar PostgreSQL ni Docker para desarrollo local: el backend incluye un
PostgreSQL local (`embedded-postgres`) que se levanta con un comando.

## Configuración

```bash
cd backend
cp .env.example .env
```

Variables de entorno (`backend/.env`, ver `backend/.env.example`):

| Variable           | Descripción                                                              |
| ------------------ | ------------------------------------------------------------------------ |
| `DATABASE_URL`     | URL de PostgreSQL. Las pruebas e2e crean una base limpia en este servidor. |
| `FILE_STORAGE_PATH`| Obligatoria. Carpeta donde se guardan los PDF de tutorías; sin ella el backend no arranca. |
| `JWT_SECRET`       | Secreto para firmar los JWT de acceso (24 h) y renovación (7 días).      |
| `FRONTEND_ORIGIN`  | Origen del frontend permitido por CORS (por defecto `http://localhost:3000`). |
| `PORT`             | Puerto HTTP del backend (opcional, 3001 por defecto; el 3000 es del frontend). |

No suba `.env` al repositorio.

## Base de datos local

En una terminal, dentro de `backend/`:

```bash
npm install
npm run db:start
```

Esto inicializa (la primera vez) y levanta PostgreSQL en `localhost:54329`
(usuario `postgres`, contraseña `postgres`), con los datos en `backend/.pgdata/`.
Deje esa terminal abierta; `Ctrl+C` lo detiene.

## Backend

```bash
cd backend
npm run start:dev      # desarrollo
npm run build          # compilación
npm run test:e2e       # pruebas e2e (requiere PostgreSQL activo y DATABASE_URL)
```

Ruta de salud: `GET /health`
- `200 {"status":"ok","database":"ok"}` cuando la base de datos está disponible.
- `503` con mensaje `La base de datos no está disponible` en caso contrario.

Autenticación:
- `POST /auth/login` con `{ email, password }` responde `{ accessToken, refreshToken }`.
- `POST /auth/refresh` con `{ refreshToken }` responde `{ accessToken }`.
- `GET /auth/me` requiere `Authorization: Bearer <accessToken>`.
- `GET /student-history?periodId=<uuid>` (solo alumno) responde `{ periodId, avance, tutorias }`; sin `periodId` usa el periodo de la asignación más reciente.

Las pruebas e2e usan la API HTTP y una base PostgreSQL nueva en cada ejecución, que se elimina al terminar.

## Primer administrador

Con PostgreSQL activo y `backend/.env` configurado, dentro de `backend/`:

```bash
npm run create:admin   # pide correo, nombre y contraseña (mínimo 8 caracteres)
```

Aplica las migraciones pendientes, así que funciona en una base vacía. No hay contraseñas por defecto.

## Actualizar una base con datos

Solo puede haber un periodo abierto. Si la base tiene varios, la migración `EnforceSingleOpenPeriod`
(se aplica al arrancar el backend) conserva el que contiene la fecha de hoy y, si ninguno la contiene,
el de inicio más reciente. **Cierra los demás de forma irreversible**: no hay forma de reabrirlos desde
el sistema y revertir la migración tampoco lo hace. Respalde la base antes de actualizar.

Cuentas (solo admin): `GET /accounts`, `POST /accounts` y `PATCH /accounts/:id/deactivate`. Un admin no
puede desactivar su propia cuenta.

## Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # opcional: NEXT_PUBLIC_API_URL (por defecto http://localhost:3001)
npm run dev            # desarrollo, http://localhost:3000 (pantalla de login en /login)
npm run build          # compilación
```

Cada rol llega a su inicio tras iniciar sesión: admin en `/admin`, docente en `/teacher` y alumno en
`/student`. La sesión se renueva sola mientras el token de renovación (7 días) sea válido.

Si ya tenía un `backend/.env` con `PORT=3000` o un `frontend/.env.local` que apunte al puerto 3000,
cámbielos a 3001.
