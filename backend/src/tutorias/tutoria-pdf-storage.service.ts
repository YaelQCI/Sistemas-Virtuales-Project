import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';

/**
 * Guarda los PDF de tutorías en el sistema de archivos del servidor.
 * Devuelve una referencia relativa a FILE_STORAGE_PATH; la base de datos
 * nunca guarda la ruta absoluta ni el contenido del archivo.
 */
@Injectable()
export class TutoriaPdfStorage {
  private readonly root: string;

  /** Falla al arrancar si FILE_STORAGE_PATH no está definida: no hay ruta por omisión. */
  constructor(config: ConfigService) {
    const storagePath = config.get<string>('FILE_STORAGE_PATH');
    if (!storagePath) {
      throw new Error(
        'Falta la variable de entorno FILE_STORAGE_PATH: defina en backend/.env la carpeta donde se guardan los PDF de tutorías (ver .env.example)',
      );
    }
    this.root = resolve(storagePath);
  }

  async save(tutoriaId: string, content: Buffer): Promise<string> {
    const reference = `tutorias/${tutoriaId}/${randomUUID()}.pdf`;
    const absolute = this.resolveReference(reference);
    await mkdir(dirname(absolute), { recursive: true });
    await writeFile(absolute, content);
    return reference;
  }

  /** Lee un archivo guardado; devuelve null si la referencia ya no existe en disco. */
  async read(reference: string): Promise<Buffer | null> {
    try {
      return await readFile(this.resolveReference(reference));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  /** Elimina un archivo guardado. Ignora referencias vacías o ya inexistentes. */
  async remove(reference: string | null): Promise<void> {
    if (!reference) return;
    await rm(this.resolveReference(reference), { force: true });
  }

  private resolveReference(reference: string): string {
    return join(this.root, reference);
  }
}
