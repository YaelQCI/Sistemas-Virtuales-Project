import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Observable } from 'rxjs';
import { MAX_PDF_BYTES, PDF_DEMASIADO_GRANDE, PDF_NO_ADJUNTADO } from './tutoria-pdf';

/** Recibe un solo PDF en el campo `file` y traduce al español los rechazos de multer. */
@Injectable()
export class PdfUploadInterceptor extends FileInterceptor('file', {
  storage: memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
}) {
  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    try {
      // Aquí solo falla la lectura del archivo; los errores de la ruta viajan en el Observable.
      return await super.intercept(context, next);
    } catch (error) {
      if (error instanceof PayloadTooLargeException) throw new PayloadTooLargeException(PDF_DEMASIADO_GRANDE);
      if (error instanceof BadRequestException) throw new BadRequestException(PDF_NO_ADJUNTADO);
      throw error;
    }
  }
}
