import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, resolvePort } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(resolvePort(process.env));
}

void bootstrap();
