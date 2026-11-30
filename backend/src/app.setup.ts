import { INestApplication, ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { UnhandledErrorFilter } from './unhandled-error.filter';

/** Configuración HTTP compartida por la aplicación y por las pruebas e2e. */
export function configureApp(app: INestApplication): void {
  app.enableCors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000' });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new UnhandledErrorFilter(app.get(HttpAdapterHost).httpAdapter));
}

/** El frontend usa el 3000, así que el backend escucha en otro puerto por defecto. */
export function resolvePort(env: NodeJS.ProcessEnv): number {
  return Number(env.PORT || 3001);
}
