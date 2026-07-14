import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import type { ICreateUnitRequest, IUnit } from '@barbershop/contracts';
import { ProfileService } from '../../core/auth/profile.service';
import { STATUS_OPTIONS, statusSeverity } from '../../shared/status.util';
import { UnitsService } from './units.service';

@Component({
  selector: 'app-units-page',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
  ],
  templateUrl: './units-page.html',
})
export class UnitsPage {
  private readonly service = inject(UnitsService);
  protected readonly profile = inject(ProfileService);

  protected readonly items = signal<IUnit[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly pageSize = 10;

  protected search = '';
  protected statusFilter: string | null = null;
  protected readonly statusOptions = STATUS_OPTIONS;

  protected dialogVisible = signal(false);
  protected editing: IUnit | null = null;
  protected form: ICreateUnitRequest = { name: '' };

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
        sortBy: (event.sortField as string) || undefined,
        sortOrder: event.sortOrder === -1 ? 'desc' : event.sortOrder === 1 ? 'asc' : undefined,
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
    this.form = { name: '' };
    this.dialogVisible.set(true);
  }

  openEdit(unit: IUnit): void {
    this.editing = unit;
    this.form = {
      name: unit.name,
      address: unit.address ?? undefined,
      phone: unit.phone ?? undefined,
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

  toggleStatus(unit: IUnit): void {
    const request =
      unit.status === 'ACTIVE' ? this.service.deactivate(unit.id) : this.service.activate(unit.id);
    request.subscribe(() => this.reload());
  }

  private reload(): void {
    this.loadLazy(this.lastEvent ?? { first: 0 });
  }
}
