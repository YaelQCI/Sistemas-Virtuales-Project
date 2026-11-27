import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UserRole } from '../users/user-role.enum';
import { UsersService } from '../users/users.service';
import { SESION_NO_VALIDA } from './auth.service';

export const SE_REQUIERE_SESION = 'Se requiere iniciar sesión para continuar';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export type AuthenticatedRequest = Request & { user: AuthenticatedUser };

/** Exige un token de acceso válido y de un usuario activo. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException(SE_REQUIERE_SESION);
    }

    let payload: { sub?: string; type?: string };
    try {
      payload = await this.jwt.verifyAsync(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      });
    } catch {
      throw new UnauthorizedException(SESION_NO_VALIDA);
    }

    if (payload.type !== 'access' || !payload.sub) {
      throw new UnauthorizedException(SESION_NO_VALIDA);
    }

    const user = await this.users.findById(payload.sub);
    if (!user || !user.active) {
      throw new UnauthorizedException(SESION_NO_VALIDA);
    }

    request.user = { id: user.id, email: user.email, name: user.name, role: user.role };
    return true;
  }
}
