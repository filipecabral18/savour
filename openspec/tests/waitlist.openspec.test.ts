/**
 * OpenSpec — capability: waitlist
 * Mapeia: openspec/specs/waitlist/spec.md
 *
 * GERADO, NÃO EXECUTADO. Usa o harness compartilhado (openspec/support/harness.ts)
 * e a config isolada (openspec/jest.config.cjs) — fora do alcance do `pnpm test`.
 *
 * Alvo: EstablishmentsService.addToWaitlist / getWaitlistStatus / getWaitlist /
 *       removeFromWaitlist / checkInWaitlist / callNextInWaitlist
 */
import { createHarness, fixtures, type Harness } from '../support/harness';

describe('waitlist', () => {
  let h: Harness;

  beforeEach(async () => {
    h = await createHarness();
  });

  // Requirement: Entrada na fila de espera
  describe('addToWaitlist', () => {
    it('Scenario: Validação de entrada', async () => {
      await expect(
        h.service.addToWaitlist(fixtures.establishmentId, 0, 'Ana', '999'),
      ).rejects.toThrow('Guests count must be greater than zero');
    });

    it('Scenario: Estabelecimento inexistente', async () => {
      h.db.establishment.findUnique.mockResolvedValue(null);
      await expect(
        h.service.addToWaitlist(fixtures.establishmentId, 2, 'Ana', '999'),
      ).rejects.toThrow('Establishment not found');
    });

    it('Scenario: Entrada registrada com posição', async () => {
      h.db.establishment.findUnique.mockResolvedValue(fixtures.establishment());
      h.redis.client.zrank.mockResolvedValue(0); // primeira da fila

      const result = await h.service.addToWaitlist(
        fixtures.establishmentId,
        2,
        'Ana',
        '999',
      );

      expect(h.redis.client.hset).toHaveBeenCalled();
      expect(h.redis.client.zadd).toHaveBeenCalled();
      expect(result).toEqual(
        expect.objectContaining({ position: 1, status: 'WAITING' }),
      );
      expect(result.id).toBeDefined();
    });
  });

  // Requirement: Acompanhamento de status
  describe('getWaitlistStatus', () => {
    it('Scenario: Entrada inexistente', async () => {
      h.redis.client.hgetall.mockResolvedValue({});
      await expect(
        h.service.getWaitlistStatus(fixtures.establishmentId, 'missing'),
      ).rejects.toThrow('Waitlist entry not found');
    });

    it('Scenario: Status de quem ainda aguarda', async () => {
      h.redis.client.hgetall.mockResolvedValue(
        fixtures.waitlistEntry({ status: 'WAITING' }),
      );
      h.redis.client.zrank.mockResolvedValue(1); // posição 2
      h.db.establishment.findUnique.mockResolvedValue(
        fixtures.establishment({ turnoverTime: 120 }),
      );

      const result = await h.service.getWaitlistStatus(
        fixtures.establishmentId,
        'entry-1',
      );

      expect(result.position).toBe(2);
      // estimatedWaitTime = position * round(turnoverTime / 8) = 2 * 15
      expect(result.estimatedWaitTime).toBe(30);
    });
  });

  // Requirement: Listagem da fila para a recepção
  describe('getWaitlist', () => {
    it('Scenario: Fila com chamados e aguardando', async () => {
      h.redis.client.zrange
        .mockResolvedValueOnce(['called-1']) // waitlist-called
        .mockResolvedValueOnce(['waiting-1', 'waiting-2']); // waitlist
      h.redis.client.hgetall.mockImplementation((key: string) =>
        Promise.resolve(
          fixtures.waitlistEntry({
            name: key,
            status: key.includes('called') ? 'READY' : 'WAITING',
          }),
        ),
      );

      const result = await h.service.getWaitlist(fixtures.establishmentId);

      expect(result[0].position).toBe(0); // chamado primeiro
      expect(result[1].position).toBe(1); // aguardando sequencial
      expect(result[2].position).toBe(2);
    });
  });

  // Requirement: Chamar o próximo da fila
  describe('callNextInWaitlist', () => {
    it('Scenario: Fila vazia', async () => {
      h.redis.client.zrange.mockResolvedValue([]);
      const result = await h.service.callNextInWaitlist(fixtures.establishmentId);
      expect(result).toEqual({ message: 'Waitlist is empty' });
    });

    it('Scenario: Próximo promovido a READY', async () => {
      h.redis.client.zrange.mockResolvedValue(['entry-1']);
      h.redis.client.hgetall.mockResolvedValue(
        fixtures.waitlistEntry({ status: 'READY' }),
      );

      const result = await h.service.callNextInWaitlist(fixtures.establishmentId);

      expect(h.redis.client.hset).toHaveBeenCalledWith(
        'waitlist-entry:entry-1',
        'status',
        'READY',
      );
      expect(h.redis.client.zrem).toHaveBeenCalledWith(
        `waitlist:${fixtures.establishmentId}`,
        'entry-1',
      );
      expect(h.redis.client.zadd).toHaveBeenCalled();
      expect(result).toEqual(expect.objectContaining({ status: 'READY' }));
    });
  });

  // Requirement: Saída e check-in da fila
  describe('removeFromWaitlist / checkInWaitlist', () => {
    it('Scenario: Remoção de entrada inexistente', async () => {
      h.redis.client.hgetall.mockResolvedValue({});
      await expect(
        h.service.removeFromWaitlist(fixtures.establishmentId, 'missing'),
      ).rejects.toThrow('Waitlist entry not found');
    });

    it('Scenario: Saída da fila', async () => {
      h.redis.client.hgetall.mockResolvedValue(fixtures.waitlistEntry());
      const result = await h.service.removeFromWaitlist(
        fixtures.establishmentId,
        'entry-1',
      );
      expect(h.redis.client.del).toHaveBeenCalledWith('waitlist-entry:entry-1');
      expect(result).toEqual({ success: true });
    });

    it('Scenario: Check-in', async () => {
      h.redis.client.hgetall.mockResolvedValue(fixtures.waitlistEntry());
      const result = await h.service.checkInWaitlist(
        fixtures.establishmentId,
        'entry-1',
      );
      expect(h.redis.client.del).toHaveBeenCalledWith('waitlist-entry:entry-1');
      expect(result).toEqual({ success: true });
    });
  });
});
