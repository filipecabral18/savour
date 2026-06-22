/**
 * OpenSpec — capability: availability
 * Mapeia: openspec/specs/availability/spec.md
 *
 * GERADO, NÃO EXECUTADO. Usa o harness compartilhado (openspec/support/harness.ts)
 * e a config isolada (openspec/jest.config.cjs) — fora do alcance do `pnpm test`.
 *
 * Alvo: EstablishmentsService.checkAvailability
 */
import { createHarness, fixtures, type Harness } from '../support/harness';

describe('availability — checkAvailability', () => {
  let h: Harness;

  beforeEach(async () => {
    h = await createHarness();
  });

  // Requirement: Validação de entrada da consulta de disponibilidade
  it('Scenario: Número de pessoas menor ou igual a zero', async () => {
    await expect(
      h.service.checkAvailability(fixtures.establishmentId, fixtures.validDateTime, 0),
    ).rejects.toThrow('Guests count must be greater than zero');
    expect(h.db.establishment.findUnique).not.toHaveBeenCalled();
  });

  it('Scenario: Data em formato inválido', async () => {
    await expect(
      h.service.checkAvailability(fixtures.establishmentId, 'not-a-date', 2),
    ).rejects.toThrow('Invalid date format');
  });

  // Requirement: Estabelecimento inexistente
  it('Scenario: Estabelecimento não encontrado', async () => {
    h.db.establishment.findUnique.mockResolvedValue(null);
    await expect(
      h.service.checkAvailability(fixtures.establishmentId, fixtures.validDateTime, 2),
    ).rejects.toThrow('Establishment not found');
  });

  // Requirement: Cálculo de disponibilidade por janela de ocupação
  it('Scenario: Há capacidade suficiente', async () => {
    h.db.establishment.findUnique.mockResolvedValue(
      fixtures.establishment({ capacity: 40 }),
    );
    h.db.reservation.findMany.mockResolvedValue([{ guests: 4 }, { guests: 6 }]);

    const result = await h.service.checkAvailability(
      fixtures.establishmentId,
      fixtures.validDateTime,
      4,
    );

    expect(result).toEqual({
      available: true,
      maxCapacity: 40,
      reservedSeats: 10,
      remainingCapacity: 30,
    });
  });

  it('Scenario: Capacidade esgotada pelas reservas sobrepostas', async () => {
    h.db.establishment.findUnique.mockResolvedValue(
      fixtures.establishment({ capacity: 10 }),
    );
    h.db.reservation.findMany.mockResolvedValue([{ guests: 8 }]);

    const result = await h.service.checkAvailability(
      fixtures.establishmentId,
      fixtures.validDateTime,
      4,
    );

    expect(result.available).toBe(false);
    expect(result.reservedSeats).toBe(8);
    expect(result.remainingCapacity).toBe(2);
  });

  it('Scenario: Reservas canceladas não contam', async () => {
    h.db.establishment.findUnique.mockResolvedValue(
      fixtures.establishment({ capacity: 20 }),
    );
    h.db.reservation.findMany.mockResolvedValue([{ guests: 2 }]);

    await h.service.checkAvailability(fixtures.establishmentId, fixtures.validDateTime, 2);

    // O service delega o filtro ao Prisma: a query deve excluir CANCELLED.
    expect(h.db.reservation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { not: 'CANCELLED' } }),
      }),
    );
  });
});
