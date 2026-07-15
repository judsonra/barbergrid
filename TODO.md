# TODO — Registro de Conflitos e Dúvidas

Conforme `docs/00-prompt-core.txt`, conflitos entre documentos são registrados aqui e a decisão arquitetural mais recente é seguida.

## Conflitos identificados

### 1. Microsserviços (README) vs Monólito Modular (Arquitetura v1 + Plano MVP v1)

- **README.md** define arquitetura baseada em microsserviços (`gateway-api`, `auth-service`, etc.).
- **Arquitetura_Tecnologias_SaaS_Barbearia_v1.docx** e **Plano_Implementacao_MVP_SaaS_Barbearia_v1.docx** (13/07/2026, mais recentes) definem **monólito modular** em monorepo (`apps/api`, `apps/worker`, `apps/web`), preparado para futura extração de serviços.
- **Decisão adotada**: monólito modular, conforme documentos mais recentes. Microsserviços permanecem como evolução futura.

### 2. Autenticação JWT próprio (README) vs Keycloak (Arquitetura v1)

- **README.md** define JWT + Refresh Token implementados pela aplicação.
- **Arquitetura v1** e **Plano MVP** definem **Keycloak** como provedor de identidade (OIDC), com JWT validado pela API.
- **Decisão adotada**: Keycloak (MVP-0104). A API valida tokens JWT emitidos pelo Keycloak — compatível com a exigência de JWT do README.

### 3. Mobile Ionic (README) vs Capacitor (Arquitetura v1)

- **README.md** define Ionic + Angular; **Arquitetura v1** define Angular + Capacitor, com primeira entrega como PWA responsiva.
- **Decisão adotada**: PWA responsiva no MVP, preparada para Capacitor (Plano MVP, seção 3).

### 4. Desktop Electron (README) vs PWA/Tauri (Arquitetura v1)

- **Decisão adotada**: fora do MVP (Plano MVP, seção 3). PWA cobre desktop; Tauri avaliado futuramente.

### 5. ORM: Prisma (README) vs "Prisma ou TypeORM" (Plano MVP-0101)

- **Decisão adotada**: **Prisma**, pois o README já o define e o Plano o sugere como primeira opção. A registrar como ADR na Fase 1 (MVP-0101).

## Dúvidas em aberto

- Nenhuma no momento.

## Fases concluídas

### Fase 4 — Filas e notificações (MVP-0401 a MVP-0405)

- BullMQ configurado com filas separadas para e-mails, lembretes e dead-letter.
- Outbox transacional no PostgreSQL garante recuperação da publicação quando o Redis estiver indisponível.
- Criação, reagendamento e cancelamento geram notificações por e-mail via provider SMTP desacoplado.
- Lembretes são agendados 24 horas antes, substituídos no reagendamento, removidos no cancelamento e revalidados pelo worker antes do envio.
- Retry exponencial, timeout, deduplicação, logs estruturados e readiness de Redis implementados na API e no worker.
- Migração aplicada e validada; testes unitários, 80 testes e2e, lint e builds concluídos com sucesso.
- Detalhes operacionais registrados em `docs/fase-4-notificacoes.md`.

**Próxima etapa:** Fase 5 — Assinaturas, limites e billing (MVP-0501 em diante).
