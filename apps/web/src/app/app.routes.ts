import { Routes } from '@angular/router';
import { MainLayout } from './layout/main-layout';
import { CustomersPage } from './features/customers/customers-page';
import { ProfessionalsPage } from './features/professionals/professionals-page';
import { SchedulesPage } from './features/operational-schedules/schedules-page';
import { ServicesPage } from './features/services/services-page';
import { UnitsPage } from './features/units/units-page';

export const routes: Routes = [
  {
    path: '',
    component: MainLayout,
    children: [
      { path: 'schedules', component: SchedulesPage },
      { path: 'units', component: UnitsPage },
      { path: 'professionals', component: ProfessionalsPage },
      { path: 'services', component: ServicesPage },
      { path: 'customers', component: CustomersPage },
      { path: '', pathMatch: 'full', redirectTo: 'schedules' },
    ],
  },
];
