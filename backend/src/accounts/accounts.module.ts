import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { AccountsController } from './accounts.controller';

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [AccountsController],
})
export class AccountsModule {}
