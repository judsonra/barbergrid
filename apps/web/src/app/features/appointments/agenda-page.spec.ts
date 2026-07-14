import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import type { IPaginatedResponse } from '@barbershop/contracts';
import { ProfileService } from '../../core/auth/profile.service';
import { CustomersService } from '../customers/customers.service';
import { OperationalSchedulesService } from '../operational-schedules/operational-schedules.service';
import { ProfessionalsService } from '../professionals/professionals.service';
import { ServicesService } from '../services/services.service';
import { UnitsService } from '../units/units.service';
import { AgendaPage } from './agenda-page';
import { AppointmentsService } from './appointments.service';

function emptyPage<T>(): IPaginatedResponse<T> {
  return { items: [], total: 0, page: 1, pageSize: 100 };
}

describe('AgendaPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AgendaPage],
      providers: [
        provideNoopAnimations(),
        { provide: AppointmentsService, useValue: { list: () => of([]) } },
        { provide: UnitsService, useValue: { list: () => of(emptyPage()) } },
        { provide: OperationalSchedulesService, useValue: { list: () => of(emptyPage()) } },
        { provide: ProfessionalsService, useValue: { list: () => of(emptyPage()) } },
        { provide: ServicesService, useValue: { list: () => of(emptyPage()) } },
        { provide: CustomersService, useValue: { list: () => of(emptyPage()) } },
        {
          provide: ProfileService,
          useValue: { canManage: () => true, role: signal('OWNER') },
        },
      ],
    }).compileComponents();
  });

  it('renderiza o cabeçalho da agenda e a mensagem de período vazio', () => {
    const fixture = TestBed.createComponent(AgendaPage);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent).toContain('Agenda');
    expect(compiled.textContent).toContain('Nenhum agendamento no período');
  });
});
