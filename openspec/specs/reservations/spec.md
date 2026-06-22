# reservations Specification

## Purpose

Criar reservas com proteção contra overbooking concorrente, listar as reservas de
um dia e atualizar o status operacional de uma reserva (check-in, no-show,
cancelamento).

Implementação: `EstablishmentsService.createReservation`, `getReservations` e
`updateReservationStatus`.

## Requirements

### Requirement: Validação de entrada na criação de reserva

O sistema SHALL rejeitar a criação de reserva quando faltar número de pessoas
válido, nome, contato ou quando a data for inválida.

#### Scenario: Número de pessoas inválido
- **WHEN** `createReservation` recebe `guests <= 0`
- **THEN** lança `BadRequestException` "Guests count must be greater than zero"

#### Scenario: Nome ausente
- **WHEN** `createReservation` recebe `name` vazio ou só com espaços
- **THEN** lança `BadRequestException` "Customer name is required"

#### Scenario: Contato ausente
- **WHEN** `createReservation` recebe `contact` vazio ou só com espaços
- **THEN** lança `BadRequestException` "Customer contact is required"

#### Scenario: Data inválida
- **WHEN** `createReservation` recebe uma data não parseável
- **THEN** lança `BadRequestException` "Invalid date format"

### Requirement: Criação atômica protegida contra overbooking

O sistema SHALL executar a criação dentro de uma transação que bloqueia o
estabelecimento (`SELECT ... FOR UPDATE`), recalcula a capacidade sobreposta dentro
da transação e só persiste a reserva se houver capacidade suficiente.

#### Scenario: Estabelecimento não encontrado dentro da transação
- **WHEN** o lock `FOR UPDATE` não retorna nenhuma linha para o `establishmentId`
- **THEN** lança `NotFoundException` "Establishment not found" e nenhuma reserva é criada

#### Scenario: Sem capacidade para o grupo
- **WHEN** a capacidade restante dentro da transação é menor que `guests`
- **THEN** lança `BadRequestException` "No availability for the requested group size at this time" e nada é persistido

#### Scenario: Reserva criada com sucesso
- **WHEN** há capacidade suficiente dentro da transação
- **THEN** persiste a reserva com `status = CONFIRMED` e retorna o registro criado

### Requirement: Listagem de reservas do dia

O sistema SHALL listar as reservas de um estabelecimento para uma data,
ordenadas por horário crescente, exigindo a data como parâmetro.

#### Scenario: Data não informada
- **WHEN** `getReservations` é chamado sem `date`
- **THEN** lança `BadRequestException` "Date is required"

#### Scenario: Lista do dia ordenada
- **WHEN** `getReservations` recebe uma data válida
- **THEN** consulta as reservas entre 00:00:00 e 23:59:59.999 daquele dia, ordenadas por `date` ascendente

### Requirement: Atualização de status de reserva

O sistema SHALL permitir mudar o status apenas para valores válidos e apenas para
reservas que pertençam ao estabelecimento informado.

#### Scenario: Status inválido
- **WHEN** `updateReservationStatus` recebe um status fora de `CONFIRMED, CHECKED_IN, NO_SHOW, CANCELLED`
- **THEN** lança `BadRequestException` listando os valores permitidos

#### Scenario: Reserva inexistente ou de outro estabelecimento
- **WHEN** a reserva não existe ou seu `establishmentId` difere do informado
- **THEN** lança `NotFoundException` "Reservation not found"

#### Scenario: Status atualizado
- **WHEN** a reserva existe, pertence ao estabelecimento e o status é válido
- **THEN** atualiza e retorna a reserva com o novo status
