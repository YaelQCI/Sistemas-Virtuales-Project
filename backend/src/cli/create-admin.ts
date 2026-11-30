// `npm run create:admin`: crea un administrador pidiendo sus datos por consola.
// Sirve para una base vacía: aplica las migraciones pendientes antes de crear la cuenta.
import { NestFactory } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import 'reflect-metadata';
import { createInterface } from 'readline';
import { Writable } from 'stream';
import { CreateAccountDto } from '../accounts/dto/create-account.dto';
import { AppModule } from '../app.module';
import { UsersService } from '../users/users.service';
import { UserRole } from '../users/user-role.enum';

async function askAccountData() {
  let hideInput = false;
  // Intermediario de la salida: permite no mostrar lo que se teclea como contraseña.
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hideInput) process.stdout.write(chunk);
      done();
    },
  });
  const terminal = Boolean(process.stdin.isTTY);
  const input = createInterface({ input: process.stdin, output, terminal });
  // El iterador no pierde líneas cuando las respuestas llegan juntas por una tubería.
  const lines = input[Symbol.asyncIterator]();

  const ask = async (question: string, hidden = false) => {
    input.setPrompt(question); // para que readline la repinte al editar la línea
    process.stdout.write(question);
    hideInput = hidden;
    const line = await lines.next();
    hideInput = false;
    if (hidden || !terminal) process.stdout.write('\n');
    if (line.done) throw new Error('Se canceló la captura de datos');
    return line.value;
  };

  try {
    return {
      email: (await ask('Correo: ')).trim(),
      name: (await ask('Nombre: ')).trim(),
      password: await ask('Contraseña: ', true),
    };
  } finally {
    input.close();
  }
}

/** Aplica las mismas reglas que el alta de cuentas desde la API. */
async function validAccount(data: Awaited<ReturnType<typeof askAccountData>>) {
  const account = plainToInstance(CreateAccountDto, { ...data, role: UserRole.ADMIN });
  const errors = await validate(account);
  if (errors.length > 0) {
    throw new Error(errors.flatMap((error) => Object.values(error.constraints ?? {})).join('. '));
  }
  return account;
}

async function main() {
  const account = await validAccount(await askAccountData());
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error'],
    abortOnError: false,
  });
  try {
    const admin = await app.get(UsersService).create(account);
    console.log(`Administrador creado: ${admin.email}`);
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(`No se pudo crear el administrador: ${error.message}`);
  process.exitCode = 1;
});
