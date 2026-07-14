import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  IAppointment,
  ICreateCustomerRequest,
  ICustomer,
  IPaginatedResponse,
  IUpdateCustomerRequest,
} from '@barbershop/contracts';
import { ApiService, QueryParams } from '../../core/http/api.service';

@Injectable({ providedIn: 'root' })
export class CustomersService {
  private readonly api = inject(ApiService);

  list(params: QueryParams): Observable<IPaginatedResponse<ICustomer>> {
    return this.api.list<ICustomer>('customers', params);
  }

  create(body: ICreateCustomerRequest): Observable<ICustomer> {
    return this.api.post<ICustomer>('customers', body);
  }

  update(id: string, body: IUpdateCustomerRequest): Observable<ICustomer> {
    return this.api.patch<ICustomer>(`customers/${id}`, body);
  }

  history(id: string): Observable<IAppointment[]> {
    return this.api.get<IAppointment[]>(`customers/${id}/appointments`);
  }
}
