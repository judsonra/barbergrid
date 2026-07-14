import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { IAuthMeResponse } from '@barbershop/contracts';
import { ApiService } from '../http/api.service';

/** Carrega e mantém o perfil do usuário autenticado (tenant e papel). */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly api = inject(ApiService);

  readonly me = signal<IAuthMeResponse | null>(null);
  readonly hasTenant = computed(() => this.me()?.profile != null);
  readonly role = computed(() => this.me()?.profile?.role ?? null);

  async load(): Promise<IAuthMeResponse | null> {
    try {
      const response = await firstValueFrom(this.api.get<IAuthMeResponse>('auth/me'));
      this.me.set(response);
      return response;
    } catch {
      this.me.set(null);
      return null;
    }
  }

  clear(): void {
    this.me.set(null);
  }

  canManage(): boolean {
    const role = this.role();
    return role === 'OWNER' || role === 'ADMIN';
  }
}
