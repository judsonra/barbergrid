import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import type {
  ICreateProfessionalRequest,
  IProfessional,
  IServiceItem,
  IUnit,
} from '@barbershop/contracts';
import { ProfileService } from '../../core/auth/profile.service';
import { STATUS_OPTIONS, statusSeverity } from '../../shared/status.util';
import { ServicesService } from '../services/services.service';
import { UnitsService } from '../units/units.service';
import { ProfessionalsService } from './professionals.service';

@Component({
  selector: 'app-professionals-page',
  imports: [
    FormsModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    MultiSelectModule,
    SelectModule,
    TableModule,
    TagModule,
  ],
  templateUrl: './professionals-page.html',
})
export class ProfessionalsPage {
  private readonly service = inject(ProfessionalsService);
  private readonly unitsService = inject(UnitsService);
  private readonly servicesService = inject(ServicesService);
  protected readonly profile = inject(ProfileService);

  protected readonly items = signal<IProfessional[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly pageSize = 10;

  protected search = '';
  protected statusFilter: string | null = null;
  protected readonly statusOptions = STATUS_OPTIONS;

  protected readonly units = signal<IUnit[]>([]);
  protected readonly services = signal<IServiceItem[]>([]);

  protected dialogVisible = signal(false);
  protected editing: IProfessional | null = null;
  protected form: ICreateProfessionalRequest = { name: '' };

  protected linksVisible = signal(false);
  protected linkTarget: IProfessional | null = null;
  protected selectedUnitIds: string[] = [];
  protected selectedServiceIds: string[] = [];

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
    this.form = { name: '' };
    this.dialogVisible.set(true);
  }

  openEdit(professional: IProfessional): void {
    this.editing = professional;
    this.form = {
      name: professional.name,
      email: professional.email ?? undefined,
      phone: professional.phone ?? undefined,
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

  openLinks(professional: IProfessional): void {
    this.linkTarget = professional;
    this.selectedUnitIds = professional.units
      .filter((link) => link.status === 'ACTIVE')
      .map((link) => link.unitId);
    this.selectedServiceIds = professional.services
      .filter((link) => link.status === 'ACTIVE')
      .map((link) => link.serviceId);
    this.unitsService
      .list({ status: 'ACTIVE', pageSize: 100 })
      .subscribe((r) => this.units.set(r.items));
    this.servicesService
      .list({ status: 'ACTIVE', pageSize: 100 })
      .subscribe((r) => this.services.set(r.items));
    this.linksVisible.set(true);
  }

  saveLinks(): void {
    if (!this.linkTarget) {
      return;
    }
    const id = this.linkTarget.id;
    this.service.setUnits(id, { unitIds: this.selectedUnitIds }).subscribe(() => {
      this.service.setServices(id, { serviceIds: this.selectedServiceIds }).subscribe(() => {
        this.linksVisible.set(false);
        this.reload();
      });
    });
  }

  toggleStatus(professional: IProfessional): void {
    const request =
      professional.status === 'ACTIVE'
        ? this.service.deactivate(professional.id)
        : this.service.activate(professional.id);
    request.subscribe(() => this.reload());
  }

  activeUnitsLabel(professional: IProfessional): string {
    const names = professional.units
      .filter((link) => link.status === 'ACTIVE')
      .map((link) => link.unitName);
    return names.length > 0 ? names.join(', ') : '—';
  }

  private reload(): void {
    this.loadLazy(this.lastEvent ?? { first: 0 });
  }
}
