// Garante DATABASE_URL nos testes: unitários usam placeholder (sem conexão);
// e2e conecta ao PostgreSQL de desenvolvimento, sobrescrevível via ambiente.
process.env.DATABASE_URL ??= 'postgresql://barbershop:barbershop-dev@localhost:5432/barbershop';
