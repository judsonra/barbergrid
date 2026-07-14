# ADR 0001 — Prisma como ORM

- **Status**: aceita
- **Data**: 2026-07-14
- **Tarefa**: MVP-0101

## Contexto

O Plano de Implementação (MVP-0101) exige a definição do ORM entre Prisma e TypeORM, com migrations versionadas. O README (contrato técnico) já define Prisma.

## Decisão

Adotar **Prisma ORM 7** com o driver adapter `@prisma/adapter-pg` para PostgreSQL.

- Schema único em `apps/api/prisma/schema.prisma`; o acesso a dados pertence à API (monólito modular). O worker não acessa o banco diretamente nesta fase; dados necessários a jobs trafegam no payload ou via REST interna.
- Migrations geradas com `prisma migrate dev` (desenvolvimento) e aplicadas com `prisma migrate deploy` (serviço one-shot `migrate` antes da API em produção, conforme seção 4.3 do plano).
- Cliente gerado em `apps/api/src/generated/prisma` (generator `prisma-client`, TypeScript, CommonJS). O diretório não é versionado: `prisma generate` roda automaticamente antes de `build` e `start:dev` (scripts `prebuild`/`prestart:dev`).
- Tabelas e colunas em `snake_case` via `@map`/`@@map`; chaves primárias UUIDv7 (`@default(uuid(7))`), ordenáveis temporalmente.
- Todo modelo de negócio inclui `tenant_id` (regra multitenant do README).

## Alternativas consideradas

- **TypeORM**: maduro, porém migrations menos determinísticas e maior fricção com tipagem estrita; o contrato técnico já apontava Prisma.

## Consequências

- Migrations passam a ser a única forma de alterar o banco (proibida alteração manual).
- O estágio de build Docker executa `prisma generate` antes do `nest build` (script `prebuild`).
- A validação de saúde (`/health/ready`) passa a verificar a conexão com o PostgreSQL.
