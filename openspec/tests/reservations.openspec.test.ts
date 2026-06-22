/**
 * OpenSpec — capability: reservations
 * Mapeia: openspec/specs/reservations/spec.md
 *
 * GERADO, NÃO EXECUTADO. Usa o harness compartilhado (openspec/support/harness.ts)
 * e a config isolada (openspec/jest.config.cjs) — fora do alcance do `pnpm test`.
 *
 * Alvo: EstablishmentsService.createReservation / getReservations /
 *       updateReservationStatus
 */
import { createHarness, fixtures, type Harness } from '../support/harness';

describe('reservations', () => {
  let h: Harness;

  beforeEach(async () => {
    h = await createHarness();
  });

  // Requirement: Validação de entrada na criação de reserva
  describe('createReservation — validação', () => {
    it('Scenario: Número de pessoas inválido', async () => {
      await expect(
        h.service.createReservation(fixtures.establishmentId, fixtures.validDateTime, 0, 'Ana', '999'),
      ).rejects.toThrow('Guests count must be greater than zero');
    });

    it('Scenario: Nome ausente', async () => {
      await expect(
        h.service.createReservation(fixtures.establishmentId, fixtures.validDateTime, 2, '   ', '999'),
      ).rejects.toThrow('Customer name is required');
    });

    it('Scenario: Contato ausente', async () => {
      await expect(
        h.service.createReservation(fixtures.establishmentId, fixtures.validDateTime, 2, 'Ana', ''),
      ).rejects.toThrow('Customer contact is required');
    });

    it('Scenario: Data inválida', async () => {
      await expect(
        h.service.createReservation(fixtures.establishmentId, 'xx', 2, 'Ana', '999'),
      ).rejects.toThrow('Invalid date format');
    });
  });

  // Requirement: Criação atômica protegida contra overbooking
  describe('createReservation — transação', () => {
    it('Scenario: Estabelecimento não encontrado dentro da transação', async () => {
      h.tx.$queryRaw.mockResolvedValue([]); // lock FOR UPDATE não retorna linhas
      await expect(
        h.service.createReservation(fixtures.establishmentId, fixtures.validDateTime, 2, 'Ana', '999'),
      ).rejects.toThrow('Establishment not found');
      expect(h.tx.reservation.create).not.toHaveBeenCalled();
    });

    it('Scenario: Sem capacidade para o grupo', async () => {
      h.tx.$queryRaw.mockResolvedValue([
        { id: fixtures.establishmentId, capacity: 4, turnoverTime: 120 },
      ]);
      h.tx.reservation.findMany.mockResolvedValue([{ guests: 3 }]); // resta 1
      await expect(
        h.service.createReservation(fixtures.establishmentId, fixtures.validDateTime, 2, 'Ana', '999'),
      ).rejects.toThrow('No availability for the requested group size at this time');
      expect(h.tx.reservation.create).not.toHaveBeenCalled();
    });

    it('Scenario: Reserva criada com sucesso', async () => {
      h.tx.$queryRaw.mockResolvedValue([
        { id: fixtures.establishmentId, capacity: 40, turnoverTime: 120 },
      ]);
      h.tx.reservation.findMany.mockResolvedValue([{ guests: 4 }]);
      h.tx.reservation.create.mockResolvedValue({ id: 'res-1', status: 'CONFIRMED' });

      const result = await h.service.createReservation(
        fixtures.establishmentId,
        fixtures.validDateTime,
        2,
        'Ana',
        '999',
      );

      expect(h.tx.reservation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'CONFIRMED', guests: 2 }),
        }),
      );
      expect(result).toEqual({ id: 'res-1', status: 'CONFIRMED' });
    });
  });

  // Requirement: Listagem de reservas do dia
  describe('getReservations', () => {
    it('Scenario: Data não informada', async () => {
      await expect(
        h.service.getReservations(fixtures.establishmentId, ''),
      ).rejects.toThrow('Date is required');
    });

    it('Scenario: Lista do dia ordenada', async () => {
      h.db.reservation.findMany.mockResolvedValue([]);
      await h.service.getReservations(fixtures.establishmentId, fixtures.date);
      expect(h.db.reservation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { date: 'asc' } }),
      );
    });
  });

  // Requirement: Atualização de status de reserva
  describe('updateReservationStatus', () => {
    it('Scenario: Status inválido', async () => {
      await expect(
        h.service.updateReservationStatus(fixtures.establishmentId, 'res-1', 'WRONG'),
      ).rejects.toThrow('Invalid status');
    });

    it('Scenario: Reserva inexistente ou de outro estabelecimento', async () => {
      h.db.reservation.findUnique.mockResolvedValue({
        id: 'res-1',
        establishmentId: 'outro',
      });
      await expect(
        h.service.updateReservationStatus(fixtures.establishmentId, 'res-1', 'CHECKED_IN'),
      ).rejects.toThrow('Reservation not found');
    });

    it('Scenario: Status atualizado', async () => {
      h.db.reservation.findUnique.mockResolvedValue({
        id: 'res-1',
        establishmentId: fixtures.establishmentId,
      });
      h.db.reservation.update.mockResolvedValue({ id: 'res-1', status: 'CHECKED_IN' });

      const result = await h.service.updateReservationStatus(
        fixtures.establishmentId,
        'res-1',
        'CHECKED_IN',
      );

      expect(result.status).toBe('CHECKED_IN');
    });
  });
});
