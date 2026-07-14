import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  ICreateUnitRequest,
  IPaginatedResponse,
  IUnit,
  IUpdateUnitRequest,
} from '@barbershop/contracts';
import { ApiService, QueryParams } from '../../core/http/api.service';

@Injectable({ providedIn: 'root' })
export class UnitsService {
  private readonly api = inject(ApiService);

  list(params: QueryParams): Observable<IPaginatedResponse<IUnit>> {
    return this.api.list<IUnit>('units', params);
  }

  create(body: ICreateUnitRequest): Observable<IUnit> {
    return this.api.post<IUnit>('units', body);
  }

  update(id: string, body: IUpdateUnitRequest): Observable<IUnit> {
    return this.api.patch<IUnit>(`units/${id}`, body);
  }

  activate(id: string): Observable<IUnit> {
    return this.api.action<IUnit>(`units/${id}/activate`);
  }

  deactivate(id: string): Observable<IUnit> {
    return this.api.action<IUnit>(`units/${id}/deactivate`);
  }
}
