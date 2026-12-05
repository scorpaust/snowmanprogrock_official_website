# visitor-messages Specification

## Purpose

Permite aos visitantes contactar a banda e comentar, protegendo a equipa de abuso e os visitantes de exposição indevida.

## Requirements

### Requirement: Contactos válidos
O sistema SHALL validar e gravar os cinco tipos de contacto e mostrar um número de pedido.

#### Scenario: Pedido certo
- **WHEN** um visitante envia um pedido válido
- **THEN** a equipa vê-o no painel como recebido

#### Scenario: Email inválido
- **WHEN** o email é inválido
- **THEN** o formulário mostra o erro e mantém o texto escrito

### Requirement: Estados de contacto coerentes
O sistema MUST usar apenas os estados recebido, pendente e resolvido.

#### Scenario: Painel
- **WHEN** existe um contacto recebido
- **THEN** o total de novos contactos no painel inclui-o

### Requirement: Comentários moderados
O sistema MUST mostrar ao público apenas comentários aprovados e MUST NOT revelar identificadores de conta.

#### Scenario: Comentário pendente
- **WHEN** um visitante pede os comentários de uma notícia
- **THEN** recebe só os aprovados dessa notícia

### Requirement: Limite de envios
O sistema MUST limitar cada endereço a 5 contactos por hora e cada cliente a 10 comentários por hora.

#### Scenario: Excesso
- **WHEN** o limite é ultrapassado
- **THEN** o pedido recebe 429 e nada é gravado
