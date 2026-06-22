/**
 * OpenSpec — capability: alternative-slots
 * Mapeia: openspec/specs/alternative-slots/spec.md
 *
 * GERADO, NÃO EXECUTADO. Usa o harness compartilhado (openspec/support/harness.ts)
 * e a config isolada (openspec/jest.config.cjs) — fora do alcance do `pnpm test`.
 *
 * Alvo: EstablishmentsService.getAlternativeSlots
 */
import { createHarness, fixtures, type Harness } from '../support/harness';

describe('alternative-slots — getAlternativeSlots', () => {
  let h: Harness;

  beforeEach(async () => {
    h = await createHarness();
  });

  // Requirement: Validação de entrada
  it('Scenario: Número de pessoas inválido', async () => {
    await expect(
      h.service.getAlternativeSlots(fixtures.establishmentId, fixtures.validDateTime, 0),
    ).rejects.toThrow('Guests count must be greater than zero');
  });

  it('Scenario: Data inválida', async () => {
    await expect(
      h.service.getAlternativeSlots(fixtures.establishmentId, 'nope', 2),
    ).rejects.toThrow('Invalid date format');
  });

  // Requirement: Estabelecimento inexistente
  it('Scenario: Estabelecimento não encontrado', async () => {
    h.db.establishment.findUnique.mockResolvedValue(null);
    await expect(
      h.service.getAlternativeSlots(fixtures.establishmentId, fixtures.validDateTime, 2),
    ).rejects.toThrow('Establishment not found');
  });

  // Requirement: Sugestão de horários disponíveis
  it('Scenario: Exclui o horário pedido', async () => {
    h.db.establishment.findUnique.mockResolvedValue(fixtures.establishment());
    h.db.reservation.findMany.mockResolvedValue([]); // tudo livre

    const result = await h.service.getAlternativeSlots(
      fixtures.establishmentId,
      fixtures.validDateTime, // 20:00
      2,
    );

    expect(result.some((s) => s.time === '20:00')).toBe(false);
  });

  it('Scenario: Retorna apenas slots que comportam o grupo', async () => {
    h.db.establishment.findUnique.mockResolvedValue(fixtures.establishment());
    h.db.reservation.findMany.mockResolvedValue([]);

    const result = await h.service.getAlternativeSlots(
      fixtures.establishmentId,
      fixtures.validDateTime,
      2,
    );

    expect(Array.isArray(result)).toBe(true);
    for (const slot of result) {
      expect(slot.remainingCapacity).toBeGreaterThanOrEqual(2);
      expect(slot).toHaveProperty('time');
    }
  });

  it('Scenario: Nenhuma alternativa disponível', async () => {
    h.db.establishment.findUnique.mockResolvedValue(
      fixtures.establishment({ capacity: 2 }),
    );
    // Reserva das 20:00 com turnover de 120min cobre toda a grade 18:00–22:30.
    h.db.reservation.findMany.mockResolvedValue([
      { date: new Date(fixtures.validDateTime), guests: 2 },
    ]);

    const result = await h.service.getAlternativeSlots(
      fixtures.establishmentId,
      fixtures.validDateTime,
      2,
    );

    expect(result).toEqual([]);
  });
});
