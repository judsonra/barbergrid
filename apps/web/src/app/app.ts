import { JsonPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import type { IAuthMeResponse } from '@barbershop/contracts';
import { environment } from '../environments/environment';
import { AuthService } from './core/auth/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, JsonPipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('BarberHub');
  protected readonly auth = inject(AuthService);
  protected readonly me = signal<IAuthMeResponse | null>(null);

  private readonly http = inject(HttpClient);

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
}
