import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { User } from '../users/user.entity';
import { UserRole } from '../users/user-role.enum';
import { UsersService } from '../users/users.service';
import { CreateAccountDto } from './dto/create-account.dto';

export const ID_CUENTA_NO_VALIDO = 'El identificador de la cuenta no es válido';
export const CUENTA_PROPIA_NO_DESACTIVABLE = 'No puede desactivar su propia cuenta';

/** Datos de una cuenta que se devuelven al cliente, sin el hash de contraseña. */
export function toAccountView(user: User) {
  return { id: user.id, email: user.email, name: user.name, role: user.role, active: user.active };
}

@Controller('accounts')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AccountsController {
  constructor(private readonly users: UsersService) {}

  @Get()
  async list() {
    return (await this.users.findAll()).map(toAccountView);
  }

  @Post()
  async create(@Body() body: CreateAccountDto) {
    return toAccountView(await this.users.create(body));
  }

  @Patch(':id/deactivate')
  async deactivate(
    @Param(
      'id',
      new ParseUUIDPipe({ exceptionFactory: () => new BadRequestException(ID_CUENTA_NO_VALIDO) }),
    )
    id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    if (id.toLowerCase() === request.user.id) {
      throw new ConflictException(CUENTA_PROPIA_NO_DESACTIVABLE);
    }
    return toAccountView(await this.users.deactivate(id));
  }
}
