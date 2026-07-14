import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  ICreateServiceRequest,
  IPaginatedResponse,
  IServiceItem,
  IUpdateServiceRequest,
} from '@barbershop/contracts';
import { ApiService, QueryParams } from '../../core/http/api.service';

@Injectable({ providedIn: 'root' })
export class ServicesService {
  private readonly api = inject(ApiService);

  list(params: QueryParams): Observable<IPaginatedResponse<IServiceItem>> {
    return this.api.list<IServiceItem>('services', params);
  }

  create(body: ICreateServiceRequest): Observable<IServiceItem> {
    return this.api.post<IServiceItem>('services', body);
  }

  update(id: string, body: IUpdateServiceRequest): Observable<IServiceItem> {
    return this.api.patch<IServiceItem>(`services/${id}`, body);
  }

  activate(id: string): Observable<IServiceItem> {
    return this.api.action<IServiceItem>(`services/${id}/activate`);
  }

  deactivate(id: string): Observable<IServiceItem> {
    return this.api.action<IServiceItem>(`services/${id}/deactivate`);
  }
}
