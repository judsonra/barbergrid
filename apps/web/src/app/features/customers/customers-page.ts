import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import type { IAppointment, ICreateCustomerRequest, ICustomer } from '@barbershop/contracts';
import { ProfileService } from '../../core/auth/profile.service';
import { formatDateTime } from '../../shared/datetime.util';
import {
  appointmentStatusLabel,
  appointmentStatusSeverity,
} from '../appointments/appointment-status.util';
import { CustomersService } from './customers.service';

@Component({
  selector: 'app-customers-page',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TableModule,
    TagModule,
    TextareaModule,
  ],
  templateUrl: './customers-page.html',
})
export class CustomersPage {
  private readonly service = inject(CustomersService);
  protected readonly profile = inject(ProfileService);

  protected readonly items = signal<ICustomer[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly pageSize = 10;

  protected search = '';

  protected dialogVisible = signal(false);
  protected editing: ICustomer | null = null;
  protected form: ICreateCustomerRequest = { name: '' };

  // Histórico de atendimentos
  protected readonly historyVisible = signal(false);
  protected readonly historyLoading = signal(false);
  protected readonly history = signal<IAppointment[]>([]);
  protected historyCustomer: ICustomer | null = null;

  protected readonly statusLabel = appointmentStatusLabel;
  protected readonly statusSeverity = appointmentStatusSeverity;
  protected readonly dateTime = formatDateTime;

  private lastEvent: TableLazyLoadEvent | null = null;

  loadLazy(event: TableLazyLoadEvent): void {
    this.lastEvent = event;
    this.loading.set(true);
    const page = Math.floor((event.first ?? 0) / this.pageSize) + 1;
    this.service
      .list({ page, pageSize: this.pageSize, search: this.search || undefined })
      .subscribe({
        next: (response) => {
          this.items.set(response.items);
          this.total.set(response.total);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  applyFilters(): void {
    this.loadLazy({ ...this.lastEvent, first: 0 });
  }

  openCreate(): void {
    this.editing = null;
    this.form = { name: '' };
    this.dialogVisible.set(true);
  }

  openEdit(customer: ICustomer): void {
    this.editing = customer;
    this.form = {
      name: customer.name,
      email: customer.email ?? undefined,
      phone: customer.phone ?? undefined,
      notes: customer.notes ?? undefined,
    };
    this.dialogVisible.set(true);
  }

  save(): void {
    const request = this.editing
      ? this.service.update(this.editing.id, this.form)
      : this.service.create(this.form);
    request.subscribe(() => {
      this.dialogVisible.set(false);
      this.reload();
    });
  }

  openHistory(customer: ICustomer): void {
    this.historyCustomer = customer;
    this.history.set([]);
    this.historyLoading.set(true);
    this.historyVisible.set(true);
    this.service.history(customer.id).subscribe({
      next: (list) => {
        this.history.set(list);
        this.historyLoading.set(false);
      },
      error: () => this.historyLoading.set(false),
    });
  }

  private reload(): void {
    this.loadLazy(this.lastEvent ?? { first: 0 });
  }
}
