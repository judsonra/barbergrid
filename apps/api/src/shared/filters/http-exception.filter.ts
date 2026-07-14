import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantContextService } from '../../infrastructure/tenant-context/tenant-context.service';

interface IErrorResponseBody {
  statusCode: number;
  message: string | string[];
  error: string;
  requestId?: string;
  timestamp: string;
  path: string;
}

/**
 * Filtro global de exceções: nunca expõe stack trace ao cliente,
 * padroniza o corpo do erro e registra log estruturado com contexto de tenant/request.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpException');

  constructor(private readonly tenantContext: TenantContextService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const { message, error } = this.resolveMessage(exception, status);
    const context = this.tenantContext.current();

    const body: IErrorResponseBody = {
      statusCode: status,
      message,
      error,
      ...(context?.requestId ? { requestId: context.requestId } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
    };

    const logPayload = {
      requestId: context?.requestId,
      tenantId: context?.tenantId,
      userId: context?.userId,
      method: request.method,
      path: request.url,
      statusCode: status,
    };

    if (status >= 500) {
      this.logger.error(
        JSON.stringify(logPayload),
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(JSON.stringify({ ...logPayload, message }));
    }

    response.status(status).json(body);
  }

  private resolveMessage(
    exception: unknown,
    status: number,
  ): { message: string | string[]; error: string } {
    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        return { message: payload, error: exception.name };
      }
      const record = payload as { message?: string | string[]; error?: string };
      return {
        message: record.message ?? exception.message,
        error: record.error ?? exception.name,
      };
    }

    // Exceções não tratadas: mensagem genérica, detalhes só no log.
    if (status >= 500) {
      return { message: 'Erro interno do servidor', error: 'InternalServerError' };
    }
    return { message: 'Erro ao processar a requisição', error: 'Error' };
  }
}
