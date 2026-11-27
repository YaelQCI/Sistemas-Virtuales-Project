import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import { dirname, join, resolve } from 'path';

const DEFAULT_STORAGE_PATH = './storage';

/**
 * Guarda los PDF de tutorías en el sistema de archivos del servidor.
 * Devuelve una referencia relativa a FILE_STORAGE_PATH; la base de datos
 * nunca guarda la ruta absoluta ni el contenido del archivo.
 */
@Injectable()
export class TutoriaPdfStorage {
  constructor(private readonly config: ConfigService) {}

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
    const root = resolve(this.config.get<string>('FILE_STORAGE_PATH') ?? DEFAULT_STORAGE_PATH);
    return join(root, reference);
  }
}
