import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  ICreateProfessionalRequest,
  IPaginatedResponse,
  IProfessional,
  ISetProfessionalServicesRequest,
  ISetProfessionalUnitsRequest,
  IUpdateProfessionalRequest,
} from '@barbershop/contracts';
import { ApiService, QueryParams } from '../../core/http/api.service';

@Injectable({ providedIn: 'root' })
export class ProfessionalsService {
  private readonly api = inject(ApiService);

  list(params: QueryParams): Observable<IPaginatedResponse<IProfessional>> {
    return this.api.list<IProfessional>('professionals', params);
  }

  create(body: ICreateProfessionalRequest): Observable<IProfessional> {
    return this.api.post<IProfessional>('professionals', body);
  }

  update(id: string, body: IUpdateProfessionalRequest): Observable<IProfessional> {
    return this.api.patch<IProfessional>(`professionals/${id}`, body);
  }

  setUnits(id: string, body: ISetProfessionalUnitsRequest): Observable<IProfessional> {
    return this.api.put<IProfessional>(`professionals/${id}/units`, body);
  }

  setServices(id: string, body: ISetProfessionalServicesRequest): Observable<IProfessional> {
    return this.api.put<IProfessional>(`professionals/${id}/services`, body);
  }

  activate(id: string): Observable<IProfessional> {
    return this.api.action<IProfessional>(`professionals/${id}/activate`);
  }

  deactivate(id: string): Observable<IProfessional> {
    return this.api.action<IProfessional>(`professionals/${id}/deactivate`);
  }
}
