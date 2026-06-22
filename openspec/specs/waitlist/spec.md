# waitlist Specification

## Purpose

Gerenciar a fila de espera virtual de um estabelecimento, mantida no Redis: entrada
na fila, acompanhamento de posição/tempo estimado, listagem para a recepção,
chamada do próximo, check-in e saída da fila.

Implementação: `EstablishmentsService.addToWaitlist`, `getWaitlistStatus`,
`getWaitlist`, `removeFromWaitlist`, `checkInWaitlist`, `callNextInWaitlist`.

Estruturas no Redis:
- `waitlist:<establishmentId>` — sorted set da fila ativa (score = timestamp)
- `waitlist-called:<establishmentId>` — sorted set dos já chamados
- `waitlist-entry:<entryId>` — hash com os dados da entrada

## Requirements

### Requirement: Entrada na fila de espera

O sistema SHALL validar pessoas/nome/contato, exigir que o estabelecimento exista,
gravar a entrada como hash, adicioná-la ao sorted set da fila ativa e retornar a
posição atual.

#### Scenario: Validação de entrada
- **WHEN** `addToWaitlist` recebe `guests <= 0`, `name` vazio ou `contact` vazio
- **THEN** lança `BadRequestException` com a mensagem correspondente ao campo inválido

#### Scenario: Estabelecimento inexistente
- **WHEN** `addToWaitlist` recebe um `establishmentId` que não existe
- **THEN** lança `NotFoundException` "Establishment not found"

#### Scenario: Entrada registrada com posição
- **WHEN** os dados são válidos e o estabelecimento existe
- **THEN** grava o hash `waitlist-entry:<id>`, faz `zadd` na fila ativa e retorna `{ id, position, status: 'WAITING' }` com `position = rank + 1`

### Requirement: Acompanhamento de status

O sistema SHALL retornar status, posição e tempo estimado de espera de uma entrada
existente; a posição só é recalculada enquanto o status for `WAITING`.

#### Scenario: Entrada inexistente
- **WHEN** `getWaitlistStatus` recebe um `entryId` sem hash correspondente
- **THEN** lança `NotFoundException` "Waitlist entry not found"

#### Scenario: Status de quem ainda aguarda
- **WHEN** a entrada existe com `status = WAITING`
- **THEN** retorna posição (`rank + 1`) e `estimatedWaitTime = position * round(turnoverTime / 8)`

### Requirement: Listagem da fila para a recepção

O sistema SHALL listar primeiro os já chamados (`waitlist-called`) e depois os que
aguardam (`waitlist`), atribuindo posição sequencial apenas aos que aguardam.

#### Scenario: Fila com chamados e aguardando
- **WHEN** existem entradas chamadas e aguardando
- **THEN** retorna os chamados com `position: 0` seguidos dos aguardando com `position` sequencial a partir de 1

### Requirement: Chamar o próximo da fila

O sistema SHALL promover a primeira entrada da fila ativa para `READY`, removê-la da
fila ativa e registrá-la entre os chamados.

#### Scenario: Fila vazia
- **WHEN** `callNextInWaitlist` é chamado e a fila ativa está vazia
- **THEN** retorna `{ message: 'Waitlist is empty' }`

#### Scenario: Próximo promovido a READY
- **WHEN** há ao menos uma entrada na fila ativa
- **THEN** muda o status do primeiro para `READY`, faz `zrem` da fila ativa, `zadd` em `waitlist-called` e retorna a entrada com `status: 'READY'`

### Requirement: Saída e check-in da fila

O sistema SHALL remover a entrada (hash + ambos os sorted sets) tanto no check-in
quanto na saída, exigindo que a entrada exista.

#### Scenario: Remoção de entrada inexistente
- **WHEN** `removeFromWaitlist` (ou `checkInWaitlist`) recebe um `entryId` sem hash
- **THEN** lança `NotFoundException` "Waitlist entry not found"

#### Scenario: Saída da fila
- **WHEN** `removeFromWaitlist` recebe uma entrada existente
- **THEN** faz `zrem` em `waitlist` e `waitlist-called`, `del` no hash e retorna `{ success: true }`

#### Scenario: Check-in
- **WHEN** `checkInWaitlist` recebe uma entrada existente
- **THEN** remove a entrada das duas filas e do hash e retorna `{ success: true }`
