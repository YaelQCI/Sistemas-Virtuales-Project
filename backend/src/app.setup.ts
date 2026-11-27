import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Configuración HTTP compartida por la aplicación y por las pruebas e2e. */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
}
