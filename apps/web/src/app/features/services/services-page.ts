import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import type { ICreateServiceRequest, IServiceItem } from '@barbershop/contracts';
import { ProfileService } from '../../core/auth/profile.service';
import { STATUS_OPTIONS, statusSeverity } from '../../shared/status.util';
import { ServicesService } from './services.service';

@Component({
  selector: 'app-services-page',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
  ],
  templateUrl: './services-page.html',
})
export class ServicesPage {
  private readonly service = inject(ServicesService);
  protected readonly profile = inject(ProfileService);

  protected readonly items = signal<IServiceItem[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly pageSize = 10;

  protected search = '';
  protected statusFilter: string | null = null;
  protected readonly statusOptions = STATUS_OPTIONS;

  protected dialogVisible = signal(false);
  protected editing: IServiceItem | null = null;
  protected form: ICreateServiceRequest = { name: '', durationMinutes: 30, price: 0 };

  private lastEvent: TableLazyLoadEvent | null = null;
  protected readonly severity = statusSeverity;

  loadLazy(event: TableLazyLoadEvent): void {
    this.lastEvent = event;
    this.loading.set(true);
    const page = Math.floor((event.first ?? 0) / this.pageSize) + 1;
    this.service
      .list({
        page,
        pageSize: this.pageSize,
        search: this.search || undefined,
        status: this.statusFilter ?? undefined,
      })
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
    this.form = { name: '', durationMinutes: 30, price: 0 };
    this.dialogVisible.set(true);
  }

  openEdit(item: IServiceItem): void {
    this.editing = item;
    this.form = {
      name: item.name,
      description: item.description ?? undefined,
      durationMinutes: item.durationMinutes,
      price: Number(item.price),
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

  toggleStatus(item: IServiceItem): void {
    const request =
      item.status === 'ACTIVE' ? this.service.deactivate(item.id) : this.service.activate(item.id);
    request.subscribe(() => this.reload());
  }

  private reload(): void {
    this.loadLazy(this.lastEvent ?? { first: 0 });
  }
}
