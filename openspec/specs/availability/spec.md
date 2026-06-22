# availability Specification

## Purpose

Permitir que o portal do cliente consulte, para uma data/horário e um número de
pessoas, se o estabelecimento ainda tem capacidade — considerando a janela de
ocupação de mesa (`turnoverTime`) e as reservas que se sobrepõem a esse intervalo.

Implementação: `EstablishmentsService.checkAvailability`
(`apps/backend/src/establishments/establishments.service.ts`).

## Requirements

### Requirement: Validação de entrada da consulta de disponibilidade

O sistema SHALL rejeitar consultas com número de pessoas não positivo ou com data
em formato inválido, antes de qualquer acesso ao banco.

#### Scenario: Número de pessoas menor ou igual a zero
- **WHEN** `checkAvailability` é chamado com `guests = 0` (ou negativo)
- **THEN** lança `BadRequestException` com a mensagem "Guests count must be greater than zero"

#### Scenario: Data em formato inválido
- **WHEN** `checkAvailability` é chamado com uma string de data que não pode ser convertida em `Date`
- **THEN** lança `BadRequestException` com a mensagem "Invalid date format"

### Requirement: Estabelecimento inexistente

O sistema SHALL responder com erro de recurso não encontrado quando o
`establishmentId` informado não existir.

#### Scenario: Estabelecimento não encontrado
- **WHEN** `checkAvailability` é chamado com um `establishmentId` que não existe
- **THEN** lança `NotFoundException` com a mensagem "Establishment not found"

### Requirement: Cálculo de disponibilidade por janela de ocupação

O sistema SHALL considerar ocupadas as reservas cujo horário caia na janela de
`±turnoverTime` minutos em torno do horário pedido, ignorar reservas `CANCELLED`,
somar os assentos ocupados e declarar disponível quando a capacidade restante for
maior ou igual ao número de pessoas pedido.

#### Scenario: Há capacidade suficiente
- **WHEN** a soma dos assentos das reservas sobrepostas deixa capacidade restante maior ou igual a `guests`
- **THEN** retorna `{ available: true, maxCapacity, reservedSeats, remainingCapacity }` com `remainingCapacity = maxCapacity - reservedSeats`

#### Scenario: Capacidade esgotada pelas reservas sobrepostas
- **WHEN** a soma dos assentos das reservas sobrepostas deixa capacidade restante menor que `guests`
- **THEN** retorna `available: false` com o `reservedSeats` somado corretamente

#### Scenario: Reservas canceladas não contam
- **WHEN** existem reservas com `status = CANCELLED` na janela
- **THEN** elas não entram na soma de `reservedSeats` (a query filtra `status != CANCELLED`)
