/**
 * OpenSpec — Test Harness (scaffolding compartilhado)
 *
 * Centraliza os mocks de DatabaseService (Prisma) e RedisService (ioredis),
 * as fixtures reutilizáveis e o builder do módulo de teste Nest. Os arquivos
 * `openspec/tests/*.openspec.test.ts` consomem este harness.
 *
 * GERADO, NÃO EXECUTADO — ver openspec/README.md.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { EstablishmentsService } from '../../apps/backend/src/establishments/establishments.service';
import { DatabaseService } from '../../apps/backend/src/database/database.service';
import { RedisService } from '../../apps/backend/src/database/redis.service';

/**
 * Mock do DatabaseService (Prisma Client estendido).
 * Expõe `tx`, o objeto de transação entregue ao callback de `$transaction`,
 * para que os testes de criação de reserva configurem o caminho transacional.
 */
export function createDbMock() {
  const tx = {
    $queryRaw: jest.fn(),
    reservation: { findMany: jest.fn(), create: jest.fn() },
  };

  const db = {
    establishment: { findUnique: jest.fn() },
    reservation: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
    tx,
  };

  return db;
}

/** Mock do RedisService — apenas os comandos ioredis usados pelo service. */
export function createRedisMock() {
  return {
    client: {
      hset: jest.fn(),
      hgetall: jest.fn(),
      zadd: jest.fn(),
      zrem: jest.fn(),
      zrank: jest.fn(),
      zrange: jest.fn(),
      del: jest.fn(),
    },
  };
}

export type DbMock = ReturnType<typeof createDbMock>;
export type RedisMock = ReturnType<typeof createRedisMock>;

export interface Harness {
  service: EstablishmentsService;
  db: DbMock;
  redis: RedisMock;
  /** Atalho para `db.tx` — o objeto de transação mockado. */
  tx: DbMock['tx'];
  module: TestingModule;
}

/**
 * Monta um módulo Nest isolado com o EstablishmentsService real e os mocks
 * de banco/Redis injetados. Use em `beforeEach`.
 */
export async function createHarness(): Promise<Harness> {
  const db = createDbMock();
  const redis = createRedisMock();

  const module: TestingModule = await Test.createTestingModule({
    providers: [
      EstablishmentsService,
      { provide: DatabaseService, useValue: db },
      { provide: RedisService, useValue: redis },
    ],
  }).compile();

  return {
    service: module.get(EstablishmentsService),
    db,
    redis,
    tx: db.tx,
    module,
  };
}

/** Fixtures reutilizáveis entre as suítes. */
export const fixtures = {
  establishmentId: 'est-1',
  /** Data + horário válidos (slot dentro da grade de jantar). */
  validDateTime: '2026-06-22T20:00:00',
  /** Apenas a data (YYYY-MM-DD), para listagens e grade de slots. */
  date: '2026-06-22',

  establishment(overrides: Partial<{
    id: string;
    name: string;
    capacity: number;
    turnoverTime: number;
  }> = {}) {
    return {
      id: 'est-1',
      name: 'Savour Bistro',
      capacity: 40,
      turnoverTime: 120,
      ...overrides,
    };
  },

  waitlistEntry(overrides: Record<string, string> = {}) {
    return {
      id: 'entry-1',
      establishmentId: 'est-1',
      name: 'Ana',
      contact: '999',
      guests: '2',
      status: 'WAITING',
      createdAt: '2026-06-22T19:00:00.000Z',
      ...overrides,
    };
  },
};
