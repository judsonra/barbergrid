import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { forkJoin } from 'rxjs';
import type {
  ICreateOperationalScheduleRequest,
  IOperationalSchedule,
  IScheduleUsage,
  IUnit,
} from '@barbershop/contracts';
import { ProfileService } from '../../core/auth/profile.service';
import { STATUS_OPTIONS, statusSeverity } from '../../shared/status.util';
import { UnitsService } from '../units/units.service';
import { OperationalSchedulesService } from './operational-schedules.service';

@Component({
  selector: 'app-schedules-page',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
  ],
  templateUrl: './schedules-page.html',
})
export class SchedulesPage {
  private readonly service = inject(OperationalSchedulesService);
  private readonly unitsService = inject(UnitsService);
  protected readonly profile = inject(ProfileService);

  protected readonly items = signal<IOperationalSchedule[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly usage = signal<IScheduleUsage | null>(null);
  protected readonly units = signal<IUnit[]>([]);
  protected readonly pageSize = 10;

  protected statusFilter: string | null = null;
  protected readonly statusOptions = STATUS_OPTIONS;

  protected dialogVisible = signal(false);
  protected editing: IOperationalSchedule | null = null;
  protected form: ICreateOperationalScheduleRequest = { unitId: '', displayName: '' };

  private lastEvent: TableLazyLoadEvent | null = null;
  protected readonly severity = statusSeverity;

  loadLazy(event: TableLazyLoadEvent): void {
    this.lastEvent = event;
    this.loading.set(true);
    const page = Math.floor((event.first ?? 0) / this.pageSize) + 1;
    forkJoin({
      list: this.service.list({
        page,
        pageSize: this.pageSize,
        status: this.statusFilter ?? undefined,
      }),
      usage: this.service.usage(),
    }).subscribe({
      next: ({ list, usage }) => {
        this.items.set(list.items);
        this.total.set(list.total);
        this.usage.set(usage);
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
    this.form = { unitId: '', displayName: '' };
    this.unitsService.list({ status: 'ACTIVE', pageSize: 100 }).subscribe((response) => {
      this.units.set(response.items);
    });
    this.dialogVisible.set(true);
  }

  save(): void {
    this.service.create(this.form).subscribe(() => {
      this.dialogVisible.set(false);
      this.reload();
    });
  }

  toggleStatus(schedule: IOperationalSchedule): void {
    const request =
      schedule.status === 'ACTIVE'
        ? this.service.deactivate(schedule.id)
        : this.service.activate(schedule.id);
    request.subscribe(() => this.reload());
  }

  private reload(): void {
    this.loadLazy(this.lastEvent ?? { first: 0 });
  }
}
