# Guia de Contribuição

## Branches (GitFlow simplificado)

- `main` — produção; somente merges de `release/*` e `hotfix/*`.
- `develop` — integração contínua do desenvolvimento.
- `feature/*` — novas funcionalidades, a partir de `develop`.
- `bugfix/*` — correções em desenvolvimento.
- `release/*` — preparação de versão.
- `hotfix/*` — correções emergenciais em produção.

## Política de merge

- Todo merge para `develop` e `main` deve ocorrer via Pull Request.
- PR deve conter: descrição, objetivo, checklist, impactos e screenshots quando houver UI.
- Build, lint e testes devem passar antes do merge.
- Commits pequenos: uma funcionalidade concluída por commit.

## Commits (Conventional Commits)

```
feat(auth): login JWT
fix(schedule): conflito de agenda
refactor(customer): remove duplicated code
docs(readme): atualiza arquitetura
test(auth): adiciona testes login
chore(deps): atualiza dependências
```

## Versionamento

Versionamento semântico (`MAJOR.MINOR.PATCH`). Tags de release: `vX.Y.Z`.
Imagens Docker identificadas por versão e commit (`1.0.0`, `git-<sha>`); nunca `latest` como referência de release.

## Definição de Pronto

Ver seção "Definição de Pronto" no [README.md](README.md) e seção 9 do Plano de Implementação.

## Convenções de código

- Código em inglês; documentação em português.
- Classes `PascalCase`, interfaces `IUserService`, métodos `camelCase`, arquivos `kebab-case`, constantes `UPPER_CASE`.
- TypeScript estrito, ESLint e Prettier obrigatórios.
