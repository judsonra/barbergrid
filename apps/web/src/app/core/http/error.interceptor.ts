import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { catchError, throwError } from 'rxjs';

interface IApiErrorBody {
  message?: string | string[];
}

function extractMessage(error: HttpErrorResponse): string {
  const body = error.error as IApiErrorBody | null;
  const message = body?.message;
  if (Array.isArray(message)) {
    return message.join(', ');
  }
  if (typeof message === 'string') {
    return message;
  }
  if (error.status === 0) {
    return 'Não foi possível conectar ao servidor.';
  }
  return 'Ocorreu um erro inesperado. Tente novamente.';
}

/** Exibe um toast padronizado para erros da API (exceto 401, tratado pela autenticação). */
export const errorInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
) => {
  const messageService = inject(MessageService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) {
        messageService.add({
          severity: 'error',
          summary: 'Erro',
          detail: extractMessage(error),
          life: 5000,
        });
      }
      return throwError(() => error);
    }),
  );
};
