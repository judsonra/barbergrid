import { JsonPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import type { IAuthMeResponse, IOnboardingRequest, IOnboardingResponse } from '@barbershop/contracts';
import { environment } from '../environments/environment';
import { AuthService } from './core/auth/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, JsonPipe, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('BarberHub');
  protected readonly auth = inject(AuthService);
  protected readonly me = signal<IAuthMeResponse | null>(null);
  protected readonly onboardingError = signal<string | null>(null);

  protected tenantName = '';
  protected unitName = '';

  private readonly http = inject(HttpClient);

  constructor() {
    effect(() => {
      if (this.auth.authenticated()) {
        this.loadProfile();
      }
    });
  }

  login(): void {
    void this.auth.login();
  }

  logout(): void {
    void this.auth.logout();
  }

  loadProfile(): void {
    this.http.get<IAuthMeResponse>(`${environment.apiBaseUrl}/auth/me`).subscribe({
      next: (response) => this.me.set(response),
      error: () => this.me.set(null),
    });
  }

  createTenant(): void {
    this.onboardingError.set(null);
    const payload: IOnboardingRequest = {
      tenantName: this.tenantName,
      unitName: this.unitName,
    };
    this.http
      .post<IOnboardingResponse>(`${environment.apiBaseUrl}/onboarding`, payload)
      .subscribe({
        next: () => this.loadProfile(),
        error: () => this.onboardingError.set('Não foi possível criar a barbearia. Verifique os dados.'),
      });
  }
}
