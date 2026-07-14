import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  IAppointment,
  ICreateAppointmentRequest,
  IListAppointmentsQuery,
  IRescheduleAppointmentRequest,
  ISlotsResponse,
} from '@barbershop/contracts';
import { ApiService } from '../../core/http/api.service';

@Injectable({ providedIn: 'root' })
export class AppointmentsService {
  private readonly api = inject(ApiService);

  list(query: IListAppointmentsQuery): Observable<IAppointment[]> {
    return this.api.query<IAppointment[]>('appointments', { ...query });
  }

  create(body: ICreateAppointmentRequest): Observable<IAppointment> {
    return this.api.post<IAppointment>('appointments', body);
  }

  reschedule(id: string, body: IRescheduleAppointmentRequest): Observable<IAppointment> {
    return this.api.patch<IAppointment>(`appointments/${id}/reschedule`, body);
  }

  confirm(id: string): Observable<IAppointment> {
    return this.api.action<IAppointment>(`appointments/${id}/confirm`);
  }

  start(id: string): Observable<IAppointment> {
    return this.api.action<IAppointment>(`appointments/${id}/start`);
  }

  complete(id: string): Observable<IAppointment> {
    return this.api.action<IAppointment>(`appointments/${id}/complete`);
  }

  cancel(id: string): Observable<IAppointment> {
    return this.api.action<IAppointment>(`appointments/${id}/cancel`);
  }

  noShow(id: string): Observable<IAppointment> {
    return this.api.action<IAppointment>(`appointments/${id}/no-show`);
  }

  slots(scheduleId: string, serviceId: string, date: string): Observable<ISlotsResponse> {
    return this.api.query<ISlotsResponse>(`operational-schedules/${scheduleId}/slots`, {
      date,
      serviceId,
    });
  }
}
