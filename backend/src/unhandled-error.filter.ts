import { ArgumentsHost, Catch, HttpException, InternalServerErrorException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

export const SERVER_ERROR = 'Ocurrió un error en el servidor. Intente de nuevo más tarde';

/** Errores con código HTTP propio, como los del lector del cuerpo de la petición. */
function hasClientStatus(error: unknown): boolean {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return typeof status === 'number' && status >= 400 && status < 500;
}

/** Responde en español los errores no previstos; el detalle solo queda en la bitácora. */
@Catch()
export class UnhandledErrorFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(UnhandledErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (exception instanceof HttpException || hasClientStatus(exception)) {
      super.catch(exception, host);
      return;
    }
    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    super.catch(new InternalServerErrorException(SERVER_ERROR), host);
  }
}
