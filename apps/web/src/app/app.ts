import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import type { IOnboardingRequest, IOnboardingResponse } from '@barbershop/contracts';
import { AuthService } from './core/auth/auth.service';
import { ProfileService } from './core/auth/profile.service';
import { ApiService } from './core/http/api.service';

type View = 'loading' | 'login' | 'onboarding' | 'app';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, FormsModule, ButtonModule, InputTextModule, ToastModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly profile = inject(ProfileService);
  private readonly api = inject(ApiService);
  private readonly messageService = inject(MessageService);

  protected readonly ready = signal(false);
  protected tenantName = '';
  protected unitName = '';

  protected readonly view = computed<View>(() => {
    if (!this.ready()) {
      return 'loading';
    }
    if (!this.auth.authenticated()) {
      return 'login';
    }
    return this.profile.hasTenant() ? 'app' : 'onboarding';
  });

  constructor() {
    void this.bootstrap();
  }

  private async bootstrap(): Promise<void> {
    if (this.auth.authenticated()) {
      await this.profile.load();
    }
    this.ready.set(true);
  }

  login(): void {
    void this.auth.login();
  }

  createTenant(): void {
    const payload: IOnboardingRequest = { tenantName: this.tenantName, unitName: this.unitName };
    this.api.post<IOnboardingResponse>('onboarding', payload).subscribe({
      next: () => {
        void this.profile.load();
        this.messageService.add({
          severity: 'success',
          summary: 'Pronto',
          detail: 'Barbearia criada com sucesso.',
        });
      },
    });
  }
}
