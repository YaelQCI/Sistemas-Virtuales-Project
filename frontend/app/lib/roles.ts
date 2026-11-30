export type Role = 'admin' | 'docente' | 'alumno';

export type CurrentUser = { id: string; email: string; name: string; role: Role };

export type MenuOption = { href: string; label: string; description: string };

type RoleConfig = { label: string; home: string; menu: MenuOption[] };

/** Inicio y menú de cada rol. Cada pantalla vive bajo la ruta de inicio de su rol. */
export const ROLES: Record<Role, RoleConfig> = {
  admin: {
    label: 'Administración',
    home: '/admin',
    menu: [
      { href: '/admin/accounts', label: 'Cuentas', description: 'Crear y desactivar cuentas.' },
      { href: '/admin/periods', label: 'Periodos', description: 'Crear y cerrar periodos.' },
      { href: '/admin/assignments', label: 'Asignaciones', description: 'Asignar docentes a alumnos.' },
      { href: '/admin/progress', label: 'Avance', description: 'Avance global y por docente.' },
    ],
  },
  docente: {
    label: 'Docente',
    home: '/teacher',
    menu: [
      { href: '/teacher/dashboard', label: 'Dashboard', description: 'Avance de sus alumnos.' },
      { href: '/teacher/tutorias', label: 'Tutorías', description: 'Registrar y consultar tutorías.' },
    ],
  },
  alumno: {
    label: 'Alumno',
    home: '/student',
    menu: [
      { href: '/student/profile', label: 'Mi perfil', description: 'Sus datos académicos.' },
      { href: '/student/history', label: 'Historial', description: 'Sus tutorías y su avance.' },
    ],
  },
};
