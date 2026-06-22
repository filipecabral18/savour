# OpenSpec — Savour

Especificações no formato **spec-driven (OpenSpec)** da camada de regra de negócio do
backend, com os testes correspondentes mapeados 1:1.

## Estrutura

```
openspec/
├── project.md                 # contexto do projeto e convenções
├── jest.config.cjs            # harness — config jest isolada (não ligada ao app)
├── tsconfig.json              # harness — tsconfig isolado (resolve @types/jest e imports)
├── specs/                     # especificações (a "verdade" do comportamento atual)
│   ├── availability/spec.md
│   ├── reservations/spec.md
│   ├── alternative-slots/spec.md
│   └── waitlist/spec.md
├── support/                   # harness — mocks, fixtures e builder do módulo de teste
│   └── harness.ts
└── tests/                     # testes gerados, mapeados aos cenários (NÃO executados)
    ├── availability.openspec.test.ts
    ├── reservations.openspec.test.ts
    ├── alternative-slots.openspec.test.ts
    └── waitlist.openspec.test.ts
```

## Test harness

A pasta agrupa o scaffolding que tornaria os testes executáveis, **isolado** do app:

- **`support/harness.ts`** — `createHarness()` monta um módulo Nest com o
  `EstablishmentsService` real e mocks de `DatabaseService`/`RedisService` injetados;
  expõe `db`, `redis`, `tx` (objeto de transação) e `fixtures` reutilizáveis.
- **`tsconfig.json`** — carrega `@types/jest` e resolve os imports do backend **apenas
  para esta pasta**, sem tocar na config do app (resolve o `Cannot find name 'describe'`).
- **`jest.config.cjs`** — config jest dedicada (`testMatch: *.openspec.test.ts`),
  espelhando o `transform`/`moduleNameMapper` do backend.

Nenhum script do `package.json` referencia esses arquivos, então o harness existe sem
alterar `pnpm test`, `pnpm build` ou o pipeline.

Cada `### Requirement` em um `spec.md` agrupa um ou mais `#### Scenario`, e cada
`Scenario` tem um `it('Scenario: ...')` correspondente no arquivo de teste da mesma
capability. A regra de negócio vive em
`apps/backend/src/establishments/establishments.service.ts`.

## ⚠️ Gerado, não executado

Os testes foram **gerados, não executados**, conforme o escopo da atividade. Eles
ficam **fora do alcance do jest** do backend por dois motivos cumulativos:

1. Estão fora de `apps/backend/src/` (o `rootDir` do jest), e
2. usam o sufixo `*.openspec.test.ts`, que **não casa** com o `testRegex`
   configurado (`.*\.spec\.ts$`).

Logo, `pnpm test` / `pnpm test:e2e` **não os coletam nem os executam** — a aplicação
e o pipeline existentes seguem intactos. Os arquivos servem como artefato de
rastreabilidade requisito → cenário → verificação.

### Se um dia quiser executá-los (opcional, fora do escopo)

Não é necessário para a entrega. O harness já está pronto: bastaria invocar a config
jest isolada a partir do backend (que tem `jest`/`ts-jest` instalados), **sem** alterar
nada em `apps/backend/package.json`:

```bash
pnpm --filter backend exec jest --config ../../openspec/jest.config.cjs
```

Como os imports puxam o `EstablishmentsService` real (e, transitivamente, Prisma/ioredis),
uma execução de verdade pode exigir ajuste fino de resolução de módulos — por isso o
status entregue é "especificação verificável com harness pronto", não "verde comprovado".

## Mapa de rastreabilidade

| Capability | Spec | Testes | Cenários |
| --- | --- | --- | --- |
| availability | [spec](specs/availability/spec.md) | [test](tests/availability.openspec.test.ts) | 6 |
| reservations | [spec](specs/reservations/spec.md) | [test](tests/reservations.openspec.test.ts) | 12 |
| alternative-slots | [spec](specs/alternative-slots/spec.md) | [test](tests/alternative-slots.openspec.test.ts) | 6 |
| waitlist | [spec](specs/waitlist/spec.md) | [test](tests/waitlist.openspec.test.ts) | 11 |

> O health-check (`GET /`) já possui teste executável próprio em
> `apps/backend/src/app.controller.spec.ts` e, por isso, não é reescrito aqui.
