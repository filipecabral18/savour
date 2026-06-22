# Project Context — Savour

## Purpose

Savour é uma plataforma de **reservas e fila de espera virtual** para restaurantes.
Distribui a capacidade de mesas em tempo real, sugere horários alternativos quando
o horário pedido está lotado e gerencia uma fila de espera digital.

Este diretório `openspec/` documenta, no formato spec-driven do **OpenSpec**, o
comportamento esperado da camada de regra de negócio do backend. Cada cenário
(`Scenario`) tem um teste correspondente em `openspec/tests/`, formando a
rastreabilidade **requisito → cenário → teste**.

## Tech Stack

- **Backend:** NestJS 11 · TypeScript · Prisma 7 (PostgreSQL 16) · ioredis (Redis 7)
- **Frontend:** Next.js 16 · React 19 · Tailwind 4 · Clerk
- **Infra:** Docker Compose · pnpm workspaces (monorepo)

## Escopo destas specs

A lógica de negócio testável concentra-se em
`apps/backend/src/establishments/establishments.service.ts`. As capabilities
documentadas aqui cobrem esse service:

- `availability` — consulta de disponibilidade
- `reservations` — criação, listagem e mudança de status de reservas
- `alternative-slots` — sugestão de horários alternativos
- `waitlist` — fila de espera virtual (Redis)

## Convenções

- Persistência relacional via `DatabaseService` (Prisma Client estendido).
- Fila de espera via `RedisService.client` (ioredis): sorted sets
  (`waitlist:<id>`, `waitlist-called:<id>`) + hashes (`waitlist-entry:<entryId>`).
- Janela de ocupação de mesa = `turnoverTime` minutos antes e depois do horário.
- Reservas com `status = CANCELLED` não contam para ocupação.
- Erros de validação → `BadRequestException`; recurso ausente → `NotFoundException`.

## Política de testes desta entrega

> Os testes em `openspec/tests/` foram **gerados, não executados**, por decisão de
> escopo da atividade. Estão deliberadamente fora do `testRegex` do jest do backend
> (`.*\.spec\.ts$` em `src/`) — usam o sufixo `*.openspec.test.ts` e ficam fora de
> `apps/backend/src/`, de modo que `pnpm test` **não os coleta nem executa**. Servem
> como artefato de rastreabilidade entre especificação e verificação.
