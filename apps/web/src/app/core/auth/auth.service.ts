import { Injectable, signal } from '@angular/core';
import Keycloak from 'keycloak-js';
import { environment } from '../../../environments/environment';

export interface IAuthUser {
  name?: string;
  email?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly keycloak = new Keycloak({
    url: environment.keycloak.url,
    realm: environment.keycloak.realm,
    clientId: environment.keycloak.clientId,
  });

  readonly authenticated = signal(false);
  readonly user = signal<IAuthUser | null>(null);

  async init(): Promise<void> {
    try {
      const authenticated = await this.keycloak.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        checkLoginIframe: false,
      });
      this.authenticated.set(authenticated);
      if (authenticated) {
        const parsed = this.keycloak.tokenParsed as
          { name?: string; email?: string; preferred_username?: string } | undefined;
        this.user.set({
          name: parsed?.name ?? parsed?.preferred_username,
          email: parsed?.email,
        });
      }
    } catch {
      this.authenticated.set(false);
    }
  }

  login(): Promise<void> {
    return this.keycloak.login();
  }

  logout(): Promise<void> {
    return this.keycloak.logout({ redirectUri: window.location.origin });
  }

  async getToken(): Promise<string | undefined> {
    if (!this.authenticated()) {
      return undefined;
    }
    await this.keycloak.updateToken(30).catch(() => this.authenticated.set(false));
    return this.keycloak.token;
  }
}
