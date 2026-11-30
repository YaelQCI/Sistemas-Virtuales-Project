import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { verifyPassword } from './password';

export const CREDENCIALES_INCORRECTAS = 'Correo o contraseña incorrectos';
export const SESION_NO_VALIDA = 'La sesión no es válida o ha expirado. Inicie sesión de nuevo';

export type TokenType = 'access' | 'refresh';

const ACCESS_TOKEN_TTL = '24h';
const REFRESH_TOKEN_TTL = '7d';

// Hash de referencia: permite comparar aunque el correo no exista, para igualar tiempos de respuesta.
const DUMMY_HASH = `${'00'.repeat(16)}:${'00'.repeat(64)}`;

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !user.active || !passwordOk) {
      throw new UnauthorizedException(CREDENCIALES_INCORRECTAS);
    }

    return {
      accessToken: await this.signToken(user, 'access'),
      refreshToken: await this.signToken(user, 'refresh'),
    };
  }

  async refresh(refreshToken: string) {
    const payload = await this.verifyToken(refreshToken);
    if (payload?.type !== 'refresh' || !payload.sub) {
      throw new UnauthorizedException(SESION_NO_VALIDA);
    }

    const user = await this.users.findById(payload.sub);
    if (!user || !user.active) {
      throw new UnauthorizedException(SESION_NO_VALIDA);
    }

    return { accessToken: await this.signToken(user, 'access') };
  }

  /** Devuelve el payload si el token es válido y no ha vencido; si no, null. */
  verifyToken(token: string): Promise<{ sub?: string; type?: string } | null> {
    return this.jwt
      .verifyAsync<{ sub?: string; type?: string }>(token, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
      })
      .catch(() => null);
  }

  private signToken(user: User, type: TokenType): Promise<string> {
    return this.jwt.signAsync(
      { sub: user.id, role: user.role, type },
      {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: type === 'access' ? ACCESS_TOKEN_TTL : REFRESH_TOKEN_TTL,
      },
    );
  }
}
