import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { forkJoin } from 'rxjs';
import type {
  IAppointment,
  ICustomer,
  IOperationalSchedule,
  IProfessional,
  IServiceItem,
  ISlot,
  IUnit,
} from '@barbershop/contracts';
import { ProfileService } from '../../core/auth/profile.service';
import {
  addDaysISO,
  formatDate,
  formatTime,
  localMidnightUtc,
  startOfWeekISO,
  toDateISO,
} from '../../shared/datetime.util';
import { CustomersService } from '../customers/customers.service';
import { OperationalSchedulesService } from '../operational-schedules/operational-schedules.service';
import { ProfessionalsService } from '../professionals/professionals.service';
import { ServicesService } from '../services/services.service';
import { UnitsService } from '../units/units.service';
import { appointmentStatusLabel, appointmentStatusSeverity } from './appointment-status.util';
import { AppointmentsService } from './appointments.service';

interface IDayGroup {
  dateISO: string;
  label: string;
  appointments: IAppointment[];
}

@Component({
  selector: 'app-agenda-page',
  imports: [FormsModule, ButtonModule, DialogModule, SelectModule, TagModule],
  templateUrl: './agenda-page.html',
})
export class AgendaPage {
  private readonly appointments = inject(AppointmentsService);
  private readonly unitsService = inject(UnitsService);
  private readonly schedulesService = inject(OperationalSchedulesService);
  private readonly professionalsService = inject(ProfessionalsService);
  private readonly servicesService = inject(ServicesService);
  private readonly customersService = inject(CustomersService);
  protected readonly profile = inject(ProfileService);

  protected readonly view = signal<'day' | 'week'>('day');
  protected readonly dateISO = signal<string>(toDateISO(new Date()));
  protected readonly loading = signal(false);
  protected readonly items = signal<IAppointment[]>([]);

  protected readonly units = signal<IUnit[]>([]);
  protected readonly schedules = signal<IOperationalSchedule[]>([]);
  protected readonly professionals = signal<IProfessional[]>([]);

  protected unitId: string | null = null;
  protected scheduleId: string | null = null;
  protected professionalId: string | null = null;

  protected readonly statusLabel = appointmentStatusLabel;
  protected readonly statusSeverity = appointmentStatusSeverity;
  protected readonly time = formatTime;

  // --- Diálogo de novo agendamento ---
  protected readonly bookingVisible = signal(false);
  protected readonly services = signal<IServiceItem[]>([]);
  protected readonly customers = signal<ICustomer[]>([]);
  protected readonly slots = signal<ISlot[]>([]);
  protected readonly slotsLoading = signal(false);
  protected bookScheduleId: string | null = null;
  protected bookServiceId: string | null = null;
  protected bookCustomerId: string | null = null;
  protected bookDateISO = this.dateISO();
  protected selectedSlot: ISlot | null = null;

  protected readonly groups = computed<IDayGroup[]>(() => {
    const byDate = new Map<string, IAppointment[]>();
    for (const appointment of this.items()) {
      const key = toDateISO(new Date(appointment.startAt));
      const bucket = byDate.get(key) ?? [];
      bucket.push(appointment);
      byDate.set(key, bucket);
    }
    return [...byDate.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateISO, appointments]) => ({
        dateISO,
        label: formatDate(`${dateISO}T12:00:00.000Z`),
        appointments: appointments.sort((a, b) => a.startAt.localeCompare(b.startAt)),
      }));
  });

  constructor() {
    this.loadFilters();
    this.reload();
  }

  private loadFilters(): void {
    this.unitsService
      .list({ status: 'ACTIVE', pageSize: 100 })
      .subscribe((r) => this.units.set(r.items));
    this.schedulesService
      .list({ status: 'ACTIVE', pageSize: 100 })
      .subscribe((r) => this.schedules.set(r.items));
    this.professionalsService
      .list({ status: 'ACTIVE', pageSize: 100 })
      .subscribe((r) => this.professionals.set(r.items));
  }

  private period(): { from: string; to: string } {
    if (this.view() === 'week') {
      const monday = startOfWeekISO(this.dateISO());
      return {
        from: localMidnightUtc(monday).toISOString(),
        to: localMidnightUtc(addDaysISO(monday, 7)).toISOString(),
      };
    }
    return {
      from: localMidnightUtc(this.dateISO()).toISOString(),
      to: localMidnightUtc(addDaysISO(this.dateISO(), 1)).toISOString(),
    };
  }

  reload(): void {
    this.loading.set(true);
    const { from, to } = this.period();
    this.appointments
      .list({
        from,
        to,
        unitId: this.unitId ?? undefined,
        operationalScheduleId: this.scheduleId ?? undefined,
        professionalId: this.professionalId ?? undefined,
      })
      .subscribe({
        next: (list) => {
          this.items.set(list);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  setView(view: 'day' | 'week'): void {
    this.view.set(view);
    this.reload();
  }

  shiftDate(days: number): void {
    this.dateISO.set(addDaysISO(this.dateISO(), this.view() === 'week' ? days * 7 : days));
    this.reload();
  }

  goToday(): void {
    this.dateISO.set(toDateISO(new Date()));
    this.reload();
  }

  // --- Ações de estado ---
  confirm(a: IAppointment): void {
    this.appointments.confirm(a.id).subscribe(() => this.reload());
  }
  start(a: IAppointment): void {
    this.appointments.start(a.id).subscribe(() => this.reload());
  }
  complete(a: IAppointment): void {
    this.appointments.complete(a.id).subscribe(() => this.reload());
  }
  cancel(a: IAppointment): void {
    this.appointments.cancel(a.id).subscribe(() => this.reload());
  }
  noShow(a: IAppointment): void {
    this.appointments.noShow(a.id).subscribe(() => this.reload());
  }

  canConfirm(a: IAppointment): boolean {
    return a.status === 'SCHEDULED';
  }
  canStart(a: IAppointment): boolean {
    return a.status === 'SCHEDULED' || a.status === 'CONFIRMED';
  }
  canComplete(a: IAppointment): boolean {
    return a.status === 'IN_PROGRESS';
  }
  canCancel(a: IAppointment): boolean {
    return a.status === 'SCHEDULED' || a.status === 'CONFIRMED' || a.status === 'IN_PROGRESS';
  }

  // --- Novo agendamento ---
  openBooking(): void {
    this.bookScheduleId = this.scheduleId;
    this.bookServiceId = null;
    this.bookCustomerId = null;
    this.bookDateISO = this.dateISO();
    this.selectedSlot = null;
    this.slots.set([]);
    forkJoin({
      services: this.servicesService.list({ status: 'ACTIVE', pageSize: 100 }),
      customers: this.customersService.list({ pageSize: 100 }),
    }).subscribe(({ services, customers }) => {
      this.services.set(services.items);
      this.customers.set(customers.items);
    });
    this.bookingVisible.set(true);
  }

  searchSlots(): void {
    if (!this.bookScheduleId || !this.bookServiceId) {
      return;
    }
    this.slotsLoading.set(true);
    this.selectedSlot = null;
    this.appointments.slots(this.bookScheduleId, this.bookServiceId, this.bookDateISO).subscribe({
      next: (response) => {
        this.slots.set(response.slots);
        this.slotsLoading.set(false);
      },
      error: () => this.slotsLoading.set(false),
    });
  }

  book(): void {
    if (!this.bookScheduleId || !this.bookServiceId || !this.bookCustomerId || !this.selectedSlot) {
      return;
    }
    this.appointments
      .create({
        operationalScheduleId: this.bookScheduleId,
        serviceId: this.bookServiceId,
        customerId: this.bookCustomerId,
        startAt: this.selectedSlot.startAt,
      })
      .subscribe(() => {
        this.bookingVisible.set(false);
        this.reload();
      });
  }

  slotLabel(slot: ISlot): string {
    return `${formatTime(slot.startAt)} — ${slot.professionalName}`;
  }
}
