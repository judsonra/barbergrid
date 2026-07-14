# Fase 3 — Agenda e compromissos

Status: **concluída** (MVP-0301 a MVP-0307). Marco D (agenda utilizável) atingido.

## Objetivo

Permitir que a recepção administre horários sem conflito: disponibilidade por escala,
reserva sem dupla marcação, ciclo de vida do atendimento, visão de agenda e busca de
horários — tudo com timezone correto (`America/Sao_Paulo`) e persistência em UTC.

## O que foi entregue

| Tarefa   | Entrega                                                                                                                                                                                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MVP-0301 | Modelo de escala (`operational_schedule_professionals`) e bloqueios (`schedule_blocks`); `GET /operational-schedules/:id/availability?date=` calcula janelas livres (escala − bloqueios − agendamentos). Utilitários de fuso (Intl) e de subtração de intervalos. |
| MVP-0302 | `POST /appointments` com prevenção de dupla reserva sob `SELECT … FOR UPDATE` na agenda; valida janela de trabalho e calcula `endAt` pela duração do serviço.                                                                                                     |
| MVP-0303 | Ciclo de vida (`confirm`/`start`/`complete`/`cancel`/`no-show`) com transições validadas; `PATCH :id/reschedule`; `GET /appointments?from=&to=` com filtros.                                                                                                      |
| MVP-0304 | Página `/agenda` (Angular/PrimeNG): visão dia/semana, filtros por unidade/agenda/profissional, ações de estado e diálogo de reserva por slots. Verificado no navegador com login real.                                                                            |
| MVP-0305 | `GET /operational-schedules/:id/slots?date=&serviceId=` divide as janelas em horários reserváveis pela duração do serviço.                                                                                                                                        |
| MVP-0306 | `GET /customers/:id/appointments` (histórico); botão "Histórico" na ficha do cliente.                                                                                                                                                                             |
| MVP-0307 | Instantes em `timestamptz`; sessão do banco em UTC; teste prova 09:00 local → 12:00Z no banco, na API e no round-trip.                                                                                                                                            |

## Endpoints principais

- `GET /api/v1/operational-schedules/:id/availability?date=YYYY-MM-DD`
- `GET /api/v1/operational-schedules/:id/slots?date=YYYY-MM-DD&serviceId=&granularity=`
- `POST /api/v1/operational-schedules/:id/assignments` · `DELETE …/assignments/:id` (escala)
- `POST /api/v1/operational-schedules/:id/blocks` · `DELETE …/blocks/:id` (bloqueios)
- `POST /api/v1/appointments` · `GET /api/v1/appointments?from=&to=` · `GET /api/v1/appointments/:id`
- `PATCH /api/v1/appointments/:id/reschedule`
- `POST /api/v1/appointments/:id/{confirm,start,complete,cancel,no-show}`
- `GET /api/v1/customers/:id/appointments` (histórico)

## Decisões de timezone (importante)

- Horários de negócio (unidade, agenda, escala) são expressos em **horário local do tenant**
  (`TZ`, padrão `America/Sao_Paulo`); a conversão local↔UTC usa a Intl API, sem assumir UTC-3 fixo.
- Instantes (`appointments`/`schedule_blocks`) são persistidos em **UTC** (`timestamptz`), com a
  sessão do banco fixada em UTC no adapter Prisma. A API sempre expõe ISO UTC; o frontend formata
  no fuso do tenant (`environment.timeZone`).

## Testes

- 80 e2e (API) + 13 unitários (util de fuso) + 9 web (util de fuso + render da agenda).
- Cobrem: isolamento multitenant, disponibilidade (conversão UTC-3, bloqueio, agendamento),
  dupla reserva concorrente (201+409), ciclo de vida, reagendamento, slots, histórico e
  persistência UTC (banco/API/round-trip).

## Próxima fase

Fase 4 — Filas e notificações (BullMQ): MVP-0401 a MVP-0405.
