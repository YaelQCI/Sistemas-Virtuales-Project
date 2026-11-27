import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../users/user-role.enum';

export const ROLES_KEY = 'roles';

/** Restringe una ruta a los roles indicados. Debe usarse junto con JwtAuthGuard, que fija request.user. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
