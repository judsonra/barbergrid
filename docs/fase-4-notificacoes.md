# Fase 4 — Filas e notificações

Status: **concluída** (MVP-0401 a MVP-0405). Marco E atingido.

## Arquitetura

- A mutação do agendamento e seu evento são gravados atomicamente em `notification_outbox`.
- A API publica eventos pendentes no BullMQ e só então os marca como publicados.
- O worker processa `notification.email` e `notification.reminder` com retry, backoff, timeout e dead-letter.
- O PostgreSQL permanece como fonte de verdade; o lembrete revalida estado e horário antes do envio.
- `NotificationProvider` desacopla o fluxo do SMTP e permite outro canal no futuro.

## Comportamento

- Criação, reagendamento e cancelamento enviam e-mails com templates HTML e texto.
- Um lembrete é agendado para 24 horas antes (`REMINDER_LEAD_HOURS`).
- Reagendar substitui o lembrete e cancelar o remove. Compromissos dentro da antecedência não o criam.
- Clientes sem e-mail são ignorados com log estruturado.

## Filas e operação

| Fila                                | Uso                            |
| ----------------------------------- | ------------------------------ |
| `notification.email`                | E-mails imediatos              |
| `notification.reminder`             | Lembretes atrasados            |
| `notification.email.dead-letter`    | Falhas definitivas de e-mail   |
| `notification.reminder.dead-letter` | Falhas definitivas de lembrete |

Jobs usam IDs determinísticos, cinco tentativas e backoff exponencial. Jobs em dead-letter não tornam o worker indisponível; devem ser inspecionados no Redis e reprocessados somente após corrigir a causa.

## Configuração SMTP

`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_SECURE` e `SMTP_FROM` configuram o provedor. Em desenvolvimento, os padrões apontam para o Mailpit. `NOTIFICATION_TIMEOUT_MS` controla o timeout de processamento.
