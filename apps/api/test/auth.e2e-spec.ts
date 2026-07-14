import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

const KEYCLOAK_URL = process.env.KEYCLOAK_URL ?? 'http://localhost:8081';
const REALM = process.env.KEYCLOAK_REALM ?? 'barbershop';
const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID ?? 'barbershop-web';
const TEST_USER = 'owner@demo.local';
const TEST_PASSWORD = 'owner-demo-123';

async function fetchAccessToken(): Promise<string> {
  const response = await fetch(`${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: CLIENT_ID,
      username: TEST_USER,
      password: TEST_PASSWORD,
    }),
  });

  if (!response.ok) {
    throw new Error(`Keycloak token request failed: ${response.status}`);
  }

  const body = (await response.json()) as { access_token: string };
  return body.access_token;
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

  beforeAll(async () => {
    token = await fetchAccessToken();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1', { exclude: ['health/live', 'health/ready'] });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects requests without token', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('rejects requests with invalid token', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);
  });

  it('accepts a valid Keycloak token and returns identity', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toMatchObject({ email: TEST_USER });
    expect((response.body as { roles: string[] }).roles).toContain('OWNER');
    expect((response.body as { profile: unknown }).profile).toBeNull();
  });

  it('keeps health endpoints public', async () => {
    await request(app.getHttpServer()).get('/health/live').expect(200);
  });
});
