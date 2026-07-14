# Comandos padronizados do BarberHub SaaS.
# Pré-requisitos: Docker + Docker Compose v2. Nenhuma instalação local além disso.

COMPOSE_DEV  := docker compose -f compose.yaml -f compose.dev.yaml --env-file .env.dev
COMPOSE_PROD := docker compose -f compose.yaml -f compose.prod.yaml --env-file .env.prod

.PHONY: help setup dev dev-proxy build test lint migrate seed logs ps down clean prod-config prod-up prod-down

help: ## Lista os comandos disponíveis
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-14s\033[0m %s\n", $$1, $$2}'

setup: ## Cria .env.dev a partir do exemplo (se não existir)
	@test -f .env.dev || (cp .env.dev.example .env.dev && echo ".env.dev criado a partir de .env.dev.example")

dev: setup ## Sobe o ambiente de desenvolvimento completo
	$(COMPOSE_DEV) up -d --build

dev-proxy: setup ## Sobe o ambiente dev incluindo Traefik (profile proxy)
	$(COMPOSE_DEV) --profile proxy up -d --build

build: ## Constrói as imagens de todos os serviços
	$(COMPOSE_DEV) build

test: ## Executa os testes de todos os workspaces dentro do container
	$(COMPOSE_DEV) run --rm --no-deps api npm test

lint: ## Executa lint de todos os workspaces dentro do container
	$(COMPOSE_DEV) run --rm --no-deps api npm run lint

migrate: ## Aplica as migrations pendentes no banco de desenvolvimento
	$(COMPOSE_DEV) run --rm api npm run prisma:deploy --workspace @barbershop/api

migrate-new: ## Cria uma nova migration a partir do schema (uso: make migrate-new name=descricao)
	$(COMPOSE_DEV) run --rm api npm run prisma:migrate --workspace @barbershop/api -- --name $(name)

seed: ## Popula dados de desenvolvimento (disponível a partir da Fase 7)
	@echo "Seed será adicionado na Fase 7 (MVP-0701)."

logs: ## Acompanha os logs de todos os serviços
	$(COMPOSE_DEV) logs -f --tail=100

ps: ## Lista o estado dos serviços
	$(COMPOSE_DEV) ps

down: ## Derruba o ambiente de desenvolvimento (mantém volumes)
	$(COMPOSE_DEV) down

clean: ## Derruba o ambiente de desenvolvimento removendo volumes
	$(COMPOSE_DEV) down -v

prod-config: ## Valida a configuração de produção
	$(COMPOSE_PROD) config --quiet && echo "Configuração de produção válida."

prod-up: ## Sobe o ambiente de produção
	$(COMPOSE_PROD) up -d

prod-down: ## Derruba o ambiente de produção (mantém volumes)
	$(COMPOSE_PROD) down
