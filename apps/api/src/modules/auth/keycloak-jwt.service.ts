import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

export interface IKeycloakTokenPayload extends JWTPayload {
  email?: string;
  name?: string;
  preferred_username?: string;
  realm_access?: { roles?: string[] };
}

/**
 * Valida tokens JWT emitidos pelo Keycloak via JWKS.
 * KEYCLOAK_URL: base interna para buscar as chaves (ex.: http://keycloak:8080).
 * KEYCLOAK_ISSUER_URL: issuer público esperado nos tokens (ex.: http://localhost:8081/realms/barbershop).
 */
@Injectable()
export class KeycloakJwtService {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly issuer: string;

  constructor(configService: ConfigService) {
    const baseUrl = configService.getOrThrow<string>('KEYCLOAK_URL');
    const realm = configService.getOrThrow<string>('KEYCLOAK_REALM');
    const configuredIssuer = configService.get<string>('KEYCLOAK_ISSUER_URL');
    this.issuer = configuredIssuer?.length ? configuredIssuer : `${baseUrl}/realms/${realm}`;
    this.jwks = createRemoteJWKSet(
      new URL(`${baseUrl}/realms/${realm}/protocol/openid-connect/certs`),
    );
  }

  async verify(token: string): Promise<IKeycloakTokenPayload> {
    try {
      const { payload } = await jwtVerify<IKeycloakTokenPayload>(token, this.jwks, {
        issuer: this.issuer,
      });
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
