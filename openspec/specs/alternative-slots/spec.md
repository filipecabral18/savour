# alternative-slots Specification

## Purpose

Quando o horário pedido está lotado, sugerir ao cliente horários alternativos do
mesmo dia que comportem o grupo, dentro de uma grade fixa de horários de jantar.

Implementação: `EstablishmentsService.getAlternativeSlots`.

## Requirements

### Requirement: Validação de entrada

O sistema SHALL rejeitar consultas com número de pessoas não positivo ou data
inválida antes de acessar o banco.

#### Scenario: Número de pessoas inválido
- **WHEN** `getAlternativeSlots` recebe `guests <= 0`
- **THEN** lança `BadRequestException` "Guests count must be greater than zero"

#### Scenario: Data inválida
- **WHEN** `getAlternativeSlots` recebe uma data não parseável
- **THEN** lança `BadRequestException` "Invalid date format"

### Requirement: Estabelecimento inexistente

#### Scenario: Estabelecimento não encontrado
- **WHEN** `getAlternativeSlots` recebe um `establishmentId` inexistente
- **THEN** lança `NotFoundException` "Establishment not found"

### Requirement: Sugestão de horários disponíveis

O sistema SHALL avaliar a grade fixa de horários (18:00 a 22:30, de 30 em 30
minutos) para a data informada, excluir o horário exatamente igual ao pedido e
retornar apenas os horários cuja capacidade restante comporte o grupo, cada um com
sua capacidade restante.

#### Scenario: Exclui o horário pedido
- **WHEN** o horário pedido coincide exatamente com um slot da grade
- **THEN** esse slot não aparece na lista de alternativas

#### Scenario: Retorna apenas slots que comportam o grupo
- **WHEN** alguns slots têm capacidade restante maior ou igual a `guests` e outros não
- **THEN** retorna apenas os slots que comportam, no formato `{ time, remainingCapacity }`

#### Scenario: Nenhuma alternativa disponível
- **WHEN** nenhum slot da grade comporta o grupo
- **THEN** retorna uma lista vazia
