import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type { IPaginatedResponse } from '@barbershop/contracts';
import { environment } from '../../../environments/environment';

export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Cliente HTTP fino sobre a API, com base URL e montagem de query params. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private buildParams(params?: QueryParams): HttpParams {
    let httpParams = new HttpParams();
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
          httpParams = httpParams.set(key, String(value));
        }
      }
    }
    return httpParams;
  }

  list<T>(path: string, params?: QueryParams): Observable<IPaginatedResponse<T>> {
    return this.http.get<IPaginatedResponse<T>>(`${this.baseUrl}/${path}`, {
      params: this.buildParams(params),
    });
  }

  get<T>(path: string): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}/${path}`);
  }

  /** GET com query params, retornando um tipo arbitrário (ex.: array ou objeto). */
  query<T>(path: string, params?: QueryParams): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}/${path}`, { params: this.buildParams(params) });
  }

  post<T>(path: string, body: unknown): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}/${path}`, body);
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<T>(`${this.baseUrl}/${path}`, body);
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.http.put<T>(`${this.baseUrl}/${path}`, body);
  }

  action<T>(path: string): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}/${path}`, {});
  }
}
