# digital-downloads Specification

## Purpose

Entrega a música comprada apenas a quem a pagou, com um limite de downloads claro e respeitado.

## Requirements

### Requirement: Só para quem comprou
O sistema MUST entregar um ficheiro digital apenas ao cliente com uma encomenda paga, em processamento, enviada ou concluída.

#### Scenario: Compra paga
- **WHEN** o cliente abre a sua área após o pagamento
- **THEN** vê a compra e pode descarregá-la

#### Scenario: Endereço direto
- **WHEN** alguém abre o endereço interno do ficheiro pago sem autorização
- **THEN** recebe 404

### Requirement: Limite de downloads
O sistema MUST permitir 5 downloads por artigo comprado e contar cada autorização uma só vez, mesmo com pedidos simultâneos. A autorização dura 2 horas.

#### Scenario: Sexto download
- **WHEN** o cliente já usou 5 downloads
- **THEN** o pedido seguinte é recusado com uma explicação

#### Scenario: Falha de ligação
- **WHEN** o download falha e é retomado dentro de 2 horas
- **THEN** não conta outra vez

### Requirement: Ficheiros grandes
O sistema SHALL entregar ficheiros digitais até 500 MB com o nome e o tipo corretos.

#### Scenario: Álbum grande
- **WHEN** o cliente descarrega um álbum de 300 MB
- **THEN** o ficheiro final é igual ao original

### Requirement: Produto com ficheiro real
O sistema MUST impedir a venda de um produto digital sem ficheiro próprio guardado no sistema.

#### Scenario: Endereço de exemplo
- **WHEN** um produto importado só tem um endereço `example.com` ou uma partilha externa
- **THEN** não pode ser comprado até a equipa enviar o ficheiro
