# BarberHub SaaS

> Plataforma SaaS Multi-Tenant para gestão de Barbearias.

---

# Como executar

Pré-requisitos: Docker com Compose v2 e GNU Make. Nenhuma instalação local adicional.

```bash
# 1. Criar o arquivo de ambiente de desenvolvimento
make setup            # copia .env.dev.example para .env.dev

# 2. Subir o ambiente completo (api, worker, web, postgres, redis, keycloak, minio, mailpit)
make dev

# 3. Acompanhar
make ps               # estado dos serviços
make logs             # logs agregados
```

Serviços em desenvolvimento:

| Serviço        | URL                          |
| -------------- | ---------------------------- |
| Web (Angular)  | http://localhost:4200        |
| API (NestJS)   | http://localhost:3000/api/v1 |
| Keycloak       | http://localhost:8081        |
| MinIO Console  | http://localhost:9001        |
| Mailpit        | http://localhost:8025        |

Outros comandos: `make help` lista todos (`test`, `lint`, `build`, `down`, `clean`, `prod-config`, `prod-up`).

A implementação segue o Plano de Implementação em `docs/`; conflitos entre documentos estão registrados em [TODO.md](TODO.md).

---

# Objetivo

Desenvolver uma plataforma SaaS moderna para gerenciamento de barbearias, preparada para operar em milhares de estabelecimentos simultaneamente.

O sistema deverá possuir:

- Aplicação Web
- Aplicativo Mobile
- Desktop (via Electron)
- API pública
- Arquitetura baseada em microsserviços
- Multi-tenancy
- Alta disponibilidade
- Escalabilidade horizontal
- Deploy totalmente containerizado

Todo o projeto deverá ser desenvolvido visando facilidade de manutenção, escalabilidade e baixo acoplamento.

---

# Objetivo deste documento

Este documento é o contrato técnico do projeto.

Toda IA, desenvolvedor ou ferramenta automatizada que participar da implementação deve obedecer integralmente todas as regras aqui descritas.

Nenhuma implementação poderá contrariar este documento sem atualização prévia do próprio README.

---

# Stack Tecnológica

## Backend

- Node.js LTS
- TypeScript
- NestJS

## Frontend

- Angular
- PrimeNG

## Mobile

- Ionic + Angular

## Desktop

- Electron

## Banco de dados

PostgreSQL

## Cache

Redis

## Mensageria

BullMQ

utilizando Redis.

## ORM

Prisma ORM

## Autenticação

JWT

Refresh Token

RBAC

ACL

Multi Tenant

## Containerização

Docker

Docker Compose

## Proxy

Traefik

## Monitoramento

Prometheus

Grafana

Loki

---

# Arquitetura

Arquitetura baseada em microsserviços.

Cada serviço deverá possuir responsabilidade única.

Nenhum serviço poderá acessar diretamente tabelas pertencentes a outro serviço.

Toda comunicação entre serviços deverá ocorrer por:

- REST
- Eventos BullMQ
- Webhook

Nunca por acesso direto ao banco.

---

# Princípios Arquiteturais

Sempre seguir:

SOLID

DDD

Clean Architecture

Clean Code

Event Driven Architecture

CQRS (quando aplicável)

Repository Pattern

Dependency Injection

12 Factor App

---

# Multi Tenant

Todo dado pertence a um Tenant.

É proibido criar qualquer tabela sem possuir relacionamento com Tenant quando aplicável.

Todo endpoint deverá validar Tenant.

Nunca confiar em informações enviadas pelo Frontend.

---

# Organização do Projeto

Exemplo inicial:

```
backend/

    gateway-api/

    auth-service/

    tenant-service/

    barber-service/

    scheduling-service/

    billing-service/

    notification-service/

    customer-service/

frontend/

mobile/

desktop/

infra/

docker/

docs/

scripts/

```

---

# Banco de Dados

Cada microsserviço poderá possuir seu próprio schema.

Migrações deverão ser realizadas utilizando Prisma.

É proibido alterar estrutura manualmente.

Toda alteração deverá possuir migration.

---

# Docker

Todo componente deve possuir Dockerfile.

Todo ambiente deve subir através de docker-compose.

Nunca depender de instalação manual.

---

# Ambientes

Dev

Homologação

Produção

Todas as diferenças devem ocorrer apenas através de variáveis de ambiente.

Nunca alterar código para trocar ambiente.

---

# Configuração

Toda configuração deverá utilizar:

.env

.env.example

Nunca realizar commit de:

.env

certificados

senhas

tokens

---

# Logs

Utilizar logs estruturados.

Formato JSON.

Cada log deverá possuir:

timestamp

tenant

requestId

userId

service

level

message

stackTrace quando existir.

---

# Tratamento de Erros

Nunca retornar Stack Trace ao cliente.

Utilizar Exceptions padronizadas.

Toda exceção deverá ser registrada em log.

---

# API

Documentação Swagger obrigatória.

Versionamento:

/api/v1

/api/v2

Nunca quebrar compatibilidade da API.

---

# Segurança

Obrigatório:

HTTPS

JWT

Refresh Token

Rate Limit

Helmet

CORS

Validação DTO

Sanitização

Hash bcrypt

Criptografia de dados sensíveis

LGPD

Auditoria

---

# Frontend

Angular.

PrimeNG.

Sempre utilizar componentes PrimeNG.

Evitar componentes customizados quando existir equivalente.

Interface responsiva.

Mobile First.

Tema claro.

Tema escuro.

---

# Qualidade

Todo código deverá possuir:

tipagem

lint

prettier

testes

documentação

---

# Testes

Obrigatórios:

Unitários

Integração

E2E

---

# Git

Fluxo baseado em GitFlow simplificado.

main

develop

feature/*

bugfix/*

release/*

hotfix/*

---

# Commits

Obrigatório realizar commits pequenos.

Cada funcionalidade concluída deverá gerar um commit.

Formato:

feat(auth): login JWT

fix(schedule): conflito de agenda

refactor(customer): remove duplicated code

docs(readme): atualiza arquitetura

test(auth): adiciona testes login

---

# Pull Requests

Todo PR deverá conter:

Descrição

Objetivo

Checklist

Impactos

Screenshots quando houver UI

---

# Desenvolvimento Assistido por IA

Toda IA utilizada deverá seguir estas regras:

Nunca criar código duplicado.

Sempre reutilizar código existente.

Nunca criar dependências desnecessárias.

Sempre procurar arquivos relacionados antes de implementar.

Sempre verificar se já existe implementação semelhante.

Nunca remover funcionalidades existentes.

Nunca alterar comportamento sem justificativa.

Sempre documentar decisões importantes.

---

# Processo de Implementação

Cada tarefa deverá seguir exatamente esta sequência:

1. Ler documentação

2. Ler arquitetura

3. Ler README

4. Identificar dependências

5. Implementar apenas uma tarefa

6. Executar testes

7. Corrigir erros

8. Atualizar documentação

9. Atualizar changelog

10. Realizar commit

Nunca iniciar duas funcionalidades simultaneamente.

---

# Convenções

Idioma do código:

Inglês

Documentação:

Português

Comentários:

Somente quando realmente necessários.

---

# Padrão de Nomes

Classes:

PascalCase

Interfaces:

IUserService

Métodos:

camelCase

Arquivos:

kebab-case

Constantes:

UPPER_CASE

---

# Performance

Evitar:

N+1

Queries desnecessárias

Objetos gigantes

Loops duplicados

Sempre paginar consultas.

Sempre indexar campos pesquisados.

---

# Escalabilidade

Todo serviço deve ser Stateless.

Sessões apenas via Redis.

Uploads utilizando armazenamento externo.

Nenhum arquivo persistido dentro do container.

---

# Documentação

Todo módulo criado deverá possuir documentação em:

docs/

Contendo:

Objetivo

Arquitetura

Fluxo

Endpoints

Eventos

Banco

Diagramas

---

# Changelog

Toda alteração deverá atualizar:

CHANGELOG.md

seguindo padrão Keep a Changelog.

---

# Roadmap

A implementação seguirá rigorosamente o documento:

Plano de Implementação

Cada etapa somente poderá iniciar após conclusão da anterior.

---

# Definição de Pronto (Definition of Done)

Uma tarefa somente será considerada concluída quando possuir:

- Código implementado
- Testes passando
- Docker funcionando
- Documentação atualizada
- Changelog atualizado
- Build funcionando
- Sem erros de lint
- Commit realizado

---

# Regra Final

Durante todo o desenvolvimento:

- Priorizar simplicidade.
- Evitar overengineering.
- Reutilizar componentes.
- Pensar sempre em escalabilidade.
- Pensar sempre em segurança.
- Pensar sempre em manutenção.
- Pensar sempre em observabilidade.
- Nunca sacrificar qualidade para ganhar velocidade.

Este documento deve ser considerado a principal referência técnica do projeto.
