# Banco de Dados

## Objetivo

Modelo de dados do MVP, alinhado ao Plano de Implementação (MVP-0102) e à atualização do
modelo de **Agenda Operacional** (base da cobrança por agendas ativas).

## Convenções

- PostgreSQL 17; migrations exclusivamente via Prisma (`apps/api/prisma/migrations`).
- Tabelas e colunas em `snake_case`; chaves primárias UUIDv7.
- **Toda entidade de negócio possui `tenant_id`** com FK para `tenants` (`onDelete: Restrict`).
- Horários de agendamento (`appointments`, `schedule_blocks`) em colunas `timestamptz`; a sessão do banco roda em **UTC** (fixada no adapter Prisma). O fuso de negócio (`America/Sao_Paulo`) é aplicado apenas na aplicação (Intl) e na interface.
- Nada é excluído fisicamente: desativação via `status` preserva histórico.

## Diagrama

```mermaid
erDiagram
    tenants ||--o{ user_profiles : possui
    tenants ||--o{ units : possui
    tenants ||--o{ professionals : possui
    tenants ||--o{ services : possui
    tenants ||--o{ customers : possui
    units ||--o{ operational_schedules : abriga
    units ||--o{ professional_units : vincula
    professionals ||--o{ professional_units : atua
    operational_schedules ||--o{ operational_schedule_professionals : escala
    professionals ||--o{ operational_schedule_professionals : compoe
    operational_schedules ||--o{ appointments : recebe
    units ||--o{ appointments : sedia
    professionals |o--o{ appointments : atende
    customers ||--o{ appointments : agenda
    services ||--o{ appointments : executa
```

## Entidades

| Tabela                               | Papel                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `tenants`                            | Barbearia (raiz do isolamento multitenant); `slug` único global.                                             |
| `user_profiles`                      | Perfil local do usuário Keycloak (`keycloak_sub` único); papel RBAC (OWNER/ADMIN/RECEPTIONIST/PROFESSIONAL). |
| `units`                              | Unidades físicas da barbearia.                                                                               |
| `professionals`                      | Profissionais; não determinam cobrança.                                                                      |
| `professional_units`                 | Vínculo N:N profissional ↔ unidade (um profissional atua em várias unidades).                                |
| `operational_schedules`              | **Agenda Operacional** (exibida como cadeira/sala/estação); só as `ACTIVE` consomem o limite contratado.     |
| `operational_schedule_professionals` | Escala: profissional × agenda × dia da semana × faixa horária.                                               |
| `services`                           | Catálogo com duração (minutos) e preço (`decimal(10,2)`).                                                    |
| `customers`                          | Clientes; busca indexada por nome, telefone e e-mail dentro do tenant.                                       |
| `appointments`                       | Compromissos; **sempre associados a uma Agenda Operacional**; profissional opcional (definível pela escala). |
| `schedule_blocks`                    | Bloqueios da Agenda Operacional (intervalo indisponível: manutenção, folga); instantes em UTC.               |
| `audit_logs`                         | Trilha de auditoria (tenant, usuário, ação, entidade, alterações, data); escrita automática nas mutações.    |

## Regras críticas refletidas no modelo

- A cobrança é determinada pela quantidade de Agendas Operacionais com `status = ACTIVE`
  (`operational_schedules`, índice `tenant_id, status`); agendas inativas não consomem limite.
- Uma Agenda Operacional pertence a uma única unidade (`unit_id` obrigatório).
- Um profissional pode usar várias agendas e trabalhar em várias unidades (tabelas de vínculo).
- Desativação não apaga histórico: FKs `Restrict` e transições por `status`/`deactivated_at`.
- Índices de agendamento cobrem os acessos da agenda diária/semanal:
  `(tenant_id, operational_schedule_id, start_at)` e `(tenant_id, professional_id, start_at)`.

## Evolução prevista

- Fase 3: modelo de disponibilidade/exceções e bloqueios de agenda (MVP-0301).
- Fase 5: `subscriptions`/`billing` com `quantidade_maxima_agendas_operacionais` (MVP-0501+).
