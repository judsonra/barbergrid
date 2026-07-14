import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../core/auth/auth.service';
import { ProfileService } from '../core/auth/profile.service';

interface INavItem {
  label: string;
  icon: string;
  path: string;
}

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  private readonly auth = inject(AuthService);
  protected readonly profile = inject(ProfileService);

  protected readonly nav: INavItem[] = [
    { label: 'Agenda', icon: 'pi pi-calendar-clock', path: '/agenda' },
    { label: 'Agendas Op.', icon: 'pi pi-calendar', path: '/schedules' },
    { label: 'Unidades', icon: 'pi pi-building', path: '/units' },
    { label: 'Profissionais', icon: 'pi pi-users', path: '/professionals' },
    { label: 'Serviços', icon: 'pi pi-tags', path: '/services' },
    { label: 'Clientes', icon: 'pi pi-id-card', path: '/customers' },
  ];

  logout(): void {
    void this.auth.logout();
  }
}
