# Changelog

Todas as alterações notáveis deste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Added

- MVP-0301: disponibilidade da Agenda Operacional — modelo de escala (profissional × dia da semana × faixa horária, com vigência opcional) e bloqueios (`schedule_blocks`); endpoints de escala e bloqueios; cálculo de janelas livres por data (`GET /operational-schedules/:id/availability?date=`) combinando escala − bloqueios − agendamentos ativos; utilitários de fuso (horário local do tenant ↔ UTC via Intl, sem assumir UTC-3 fixo) e de subtração de intervalos; testes de timezone (America/Sao_Paulo) e e2e de disponibilidade.
- MVP-0001: estrutura inicial do monorepositório, convenções de branches e commits, registro de conflitos de documentação em `TODO.md`.
- MVP-0002: apps `api` (NestJS), `worker` (NestJS standalone) e `web` (Angular 20) com TypeScript estrito, ESLint 9, Prettier e testes; pacotes compartilhados `@barbershop/contracts`, `@barbershop/tsconfig` e `@barbershop/eslint-config`.
- MVP-0003: Dockerfiles multi-stage (`infra/docker/`) para API, worker e web; imagens finais sem dependências de desenvolvimento, executadas com usuário não root; web servida por Nginx unprivileged com fallback SPA.
- MVP-0004: `compose.yaml` (definições comuns), `compose.dev.yaml` (bind mounts, hot reload, portas de apoio) e `compose.prod.yaml` (imagens imutáveis, limites de recursos, Traefik como único ponto exposto, TLS via Let's Encrypt).
- MVP-0005: serviços PostgreSQL 17, Redis 7, Keycloak 26 (realm `barbershop` importado), MinIO, Mailpit (dev) e Traefik v3 com volumes nomeados, healthchecks, redes `public`/`internal` e rotação de logs.
- MVP-0006: `.env.example`, `.env.dev.example`, `.env.prod.example`, `Makefile` com comandos padronizados (`setup`, `dev`, `build`, `test`, `lint`, `logs`, `ps`, `down`, `clean`, `prod-config`, `prod-up`) e seção "Como executar" no README.
- MVP-0007: endpoints `/health/live` e `/health/ready` com versão da aplicação na API (módulo `health`) e no worker (servidor HTTP mínimo na porta 3001); healthchecks do Compose passam a detectar disponibilidade real.
- MVP-0101: Prisma ORM 7 com adapter PostgreSQL (ADR 0001), migração inicial (`tenants` + controle de migrations), `PrismaService`/`PrismaModule`, `/health/ready` verificando o banco, comandos `make migrate`/`make migrate-new` e serviço one-shot `migrate` no Compose de produção.
- MVP-0207: ordenação genérica nas listagens (`sortBy`/`sortOrder` com allowlist por recurso, evitando injeção de campo) e filtro de exceções global — corpo de erro padronizado (`statusCode`, `message`, `error`, `requestId`, `timestamp`, `path`), sem stack trace ao cliente, com log estruturado incluindo tenant/usuário; ordenação por coluna ligada na listagem de unidades no frontend.
- MVP-0206: telas Angular + PrimeNG para todos os cadastros (unidades, profissionais, agendas, serviços e clientes) com layout de menu lateral responsivo, tabelas paginadas com filtros, diálogos de formulário, painel de uso do plano nas agendas, vínculos de unidades/serviços do profissional via multiselect, `ApiService` genérico e `ProfileService`; login e onboarding migrados para PrimeNG.
- MVP-0205: cadastro e pesquisa de clientes — busca única por nome, telefone ou e-mail (case-insensitive) respeitando o tenant; criação e edição também para RECEPTIONIST.
- MVP-0204: CRUD de serviços — duração (5–480 min), preço decimal validado, busca e status; atribuição de serviços a profissionais via `PUT /professionals/:id/services` (vínculo N:N `professional_services` com histórico preservado).
- MVP-0203: Agendas Operacionais com limite contratado — cadastro livre (agendas nascem inativas), ativação valida o limite sob lock do tenant (ativações concorrentes não excedem o contratado), mensagem orientativa ao atingir o limite, endpoint `usage` (limite/ativas/disponíveis), desativação bloqueada com agendamentos futuros e mudança de unidade apenas com agenda inativa.
- MVP-0202: CRUD de profissionais com vínculo multi-unidade — `PUT :id/units` define o conjunto de unidades desativando vínculos removidos (histórico preservado) e reativando reincluídos; filtro por unidade.
- MVP-0201: CRUD de unidades — endpoints paginados com busca e filtro por status (`/api/v1/units`), atualização parcial, ativação/desativação preservando histórico; escrita restrita a OWNER/ADMIN; contratos compartilhados de paginação; helper de testes com tenant isolado.
- MVP-0107: auditoria básica — tabela `audit_logs` (tenant, usuário, ação, entidade, alterações, data) com escrita automática em toda mutação dos modelos de negócio via extensão tenant-scope; onboarding audita a criação do tenant.
- MVP-0106: onboarding — `POST /api/v1/onboarding` cria tenant, primeira unidade e perfil OWNER em transação (slug único gerado do nome); segundo onboarding do mesmo usuário retorna 409; frontend exibe formulário de criação da barbearia após login e dashboard quando o perfil existe.
- MVP-0105: RBAC inicial — decorator `@Roles` e guard global que exige vínculo com tenant e papel permitido (OWNER, ADMIN, RECEPTIONIST, PROFESSIONAL), com papel vindo do perfil local.
- MVP-0104: autenticação Keycloak de ponta a ponta — realm versionado com client PKCE, roles e usuário de desenvolvimento; API valida JWT via JWKS (guard global com rotas `@Public`), resolve o perfil local e define o tenant do contexto; endpoint `/api/v1/auth/me`; frontend Angular com `keycloak-js` (login, logout, interceptor Bearer e ambientes dev/prod).
- MVP-0103: contexto de tenant por requisição (AsyncLocalStorage + middleware com `x-request-id`) e client Prisma com filtro obrigatório de `tenant_id` em todos os modelos de negócio (token `TENANT_PRISMA`); testes e2e provam que um tenant não lê, altera, remove nem forja dados de outro tenant.
- MVP-0102: modelo de dados completo do MVP (`user_profiles`, `units`, `professionals`, `professional_units`, `operational_schedules`, `operational_schedule_professionals`, `services`, `customers`, `appointments`) com `tenant_id` em todas as entidades de negócio, índices de consulta de agenda e documentação com diagrama ER em `docs/database.md`.
