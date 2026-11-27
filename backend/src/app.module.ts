import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { AccountsModule } from './accounts/accounts.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { AuthModule } from './auth/auth.module';
import { DashboardsModule } from './dashboards/dashboards.module';
import { HealthModule } from './health/health.module';
import { PeriodsModule } from './periods/periods.module';
import { StudentHistoryModule } from './student-history/student-history.module';
import { StudentProfilesModule } from './student-profiles/student-profiles.module';
import { TutoriasModule } from './tutorias/tutorias.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: false,
        migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
        migrationsRun: true,
      }),
    }),
    HealthModule,
    UsersModule,
    AuthModule,
    AccountsModule,
    PeriodsModule,
    StudentProfilesModule,
    AssignmentsModule,
    TutoriasModule,
    StudentHistoryModule,
    DashboardsModule,
  ],
})
export class AppModule {}
