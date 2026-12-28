# PlanLifeDRB — rotina, hábitos e finanças num lugar só

Sistema pessoal de organização: **Início** com o resumo do dia, **Rotina** (agenda com recorrência e planos de estudo), **Hábitos** (metas, sequências e mapa de calor), **Finanças** (contas, lançamentos, orçamento e metas) e **Avisos**. Na versão completa também tem **Cofre de senhas** (senha mestre + 2FA) e um **assistente de IA** que cria rotinas e planos a partir de uma conversa.

**Demonstração ao vivo:** https://daviribrito.github.io/PlanLifeDRB-Demo/

Roda inteira no navegador, sem servidor, banco na nuvem nem cadastro: é só clicar em **Entrar na demonstração**. O Cofre abre com a palavra mestre `cofre-demo-2026` e o código 2FA `123456` (as senhas guardadas são inventadas). Mais detalhes em [Demonstração](#demonstração).

## Stack

| Parte | O que usa |
|---|---|
| `apps/web` | React 19 + Vite + TypeScript, TanStack Query, React Router. Design system próprio (`apps/web/DESIGN.md`) |
| `apps/api` | Node 22 + Fastify + Zod, Postgres (Supabase) com RLS, testes com Vitest + PGlite |
| `supabase/` | Migrations (schemas `ecossistema` e `planlifedrb`), políticas de RLS e testes do banco |
| `docs/` | ADRs, backlog, bugs encontrados pelo QA, cronologia de incidentes e especificações de design |

## Demonstração

Uma versão do sistema que roda inteira no navegador, no estilo do GesToque, publicada no GitHub Pages (`.github/workflows/demo-pages.yml`, a cada push na `main`).

- **Mesmo código:** as rotas e os serviços de `apps/api` (rotina, hábitos, finanças, avisos, início) são os do servidor de verdade. Um mini-roteador no lugar do Fastify (`apps/web/src/demo/server.ts`) registra as mesmas rotas e atende as chamadas do front para `/api/...` ali mesmo.
- **Banco:** o mesmo Postgres, via [PGlite](https://pglite.dev) (WebAssembly), guardado no IndexedDB do navegador do visitante, com as migrations reais de `supabase/migrations`.
- **Dados de exemplo:** uma pessoa fictícia com rotina, hábitos, finanças e um plano de estudos, gerados a partir do dia de hoje (`apps/web/src/demo/seed.ts`). Em **Ajustes → Demonstração** dá para recomeçar do zero.
- **Sem login:** um botão entra na demo. Não há conta, senha nem chave.
- **Cofre ligado:** abre com o acesso de demonstração mostrado na tela de entrada (palavra mestre `cofre-demo-2026` e código 2FA `123456`) e guarda senhas inventadas de serviços fictícios. A cifra (AES-256-GCM) e o scrypt rodam no navegador; só o 2FA aceita o código fixo, e só na demo.
- **Desligado na demo:** assistente de IA e voz e integrações (chaves de API, OAuth e MCP), porque dependem de servidor ou de chave.
- **Isolada do sistema real:** o modo demo só existe no build `--mode demo`. No build normal o Vite remove todo o código de `src/demo`.

Rodar no computador:

```bash
npm install
npm run dev:demo     # http://localhost:5173
npm run build:demo   # gera apps/web/dist (use DEMO_BASE=/<repositório>/ para o GitHub Pages)
```

## Rodar a versão completa

Precisa de um projeto no Supabase (Postgres + Auth). Copie `.env.example` para `.env` e `apps/web/.env.example` para `apps/web/.env`, preencha com os dados do seu projeto e rode:

```bash
npm install
npm run dev:api   # API em http://127.0.0.1:3333
npm run dev:web   # front em http://localhost:5173
```

Como criar o banco e aplicar as migrations: `supabase/README.md`.

## Testes

```bash
npm test                          # API e front
npm test -w supabase              # banco (RLS, triggers) com PGlite
npm run test:demo -w apps/web     # a API rodando como na demonstração
npm run typecheck
```

## Decisões de arquitetura

Cada decisão importante virou um ADR em `docs/adr/`: deploy com Supabase e Vercel, sessões do Cofre, notificações sem processo contínuo, idempotência, versionamento e feature flags, limite de requisições, chaves de API com OAuth e MCP, e roteamento entre várias IAs.

## Segurança (versão completa)

- RLS em todas as tabelas do Supabase; a API valida o JWT e o vínculo do usuário com o app.
- Cofre com AES-256-GCM, chave derivada da senha mestre (scrypt) e 2FA (TOTP), sessões curtas e bloqueio por tentativas.
- Limite de requisições por IP e por usuário, idempotência nas criações e logs com campos sensíveis mascarados.
