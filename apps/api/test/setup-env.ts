// Garante variáveis nos testes: unitários usam placeholders (sem conexão);
// e2e conecta aos serviços de desenvolvimento, sobrescrevíveis via ambiente.
process.env.DATABASE_URL ??= 'postgresql://barbershop:barbershop-dev@localhost:5432/barbershop';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.KEYCLOAK_URL ??= 'http://localhost:8081';
process.env.KEYCLOAK_REALM ??= 'barbershop';
process.env.KEYCLOAK_CLIENT_ID ??= 'barbershop-web';
