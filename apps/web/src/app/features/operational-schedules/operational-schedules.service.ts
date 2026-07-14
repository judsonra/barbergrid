import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  ICreateOperationalScheduleRequest,
  IOperationalSchedule,
  IPaginatedResponse,
  IScheduleUsage,
  IUpdateOperationalScheduleRequest,
} from '@barbershop/contracts';
import { ApiService, QueryParams } from '../../core/http/api.service';

@Injectable({ providedIn: 'root' })
export class OperationalSchedulesService {
  private readonly api = inject(ApiService);

  list(params: QueryParams): Observable<IPaginatedResponse<IOperationalSchedule>> {
    return this.api.list<IOperationalSchedule>('operational-schedules', params);
  }

  usage(): Observable<IScheduleUsage> {
    return this.api.get<IScheduleUsage>('operational-schedules/usage');
  }

  create(body: ICreateOperationalScheduleRequest): Observable<IOperationalSchedule> {
    return this.api.post<IOperationalSchedule>('operational-schedules', body);
  }

  update(id: string, body: IUpdateOperationalScheduleRequest): Observable<IOperationalSchedule> {
    return this.api.patch<IOperationalSchedule>(`operational-schedules/${id}`, body);
  }

  activate(id: string): Observable<IOperationalSchedule> {
    return this.api.action<IOperationalSchedule>(`operational-schedules/${id}/activate`);
  }

  deactivate(id: string): Observable<IOperationalSchedule> {
    return this.api.action<IOperationalSchedule>(`operational-schedules/${id}/deactivate`);
  }
}
