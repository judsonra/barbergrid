# Changelog

Todas as alterações notáveis deste projeto serão documentadas neste arquivo.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto adota [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Added

- MVP-0001: estrutura inicial do monorepositório, convenções de branches e commits, registro de conflitos de documentação em `TODO.md`.
- MVP-0002: apps `api` (NestJS), `worker` (NestJS standalone) e `web` (Angular 20) com TypeScript estrito, ESLint 9, Prettier e testes; pacotes compartilhados `@barbershop/contracts`, `@barbershop/tsconfig` e `@barbershop/eslint-config`.
- MVP-0003: Dockerfiles multi-stage (`infra/docker/`) para API, worker e web; imagens finais sem dependências de desenvolvimento, executadas com usuário não root; web servida por Nginx unprivileged com fallback SPA.
