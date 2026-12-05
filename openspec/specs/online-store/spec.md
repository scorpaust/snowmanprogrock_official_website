# online-store Specification

## Purpose

Permite comprar produtos da banda pelo preço certo, com stock, portes e pagamento controlados pelo servidor.

## Requirements

### Requirement: Preço correto
O sistema MUST calcular no servidor, em cêntimos inteiros, o total de produtos e portes, e cobrar esse valor exato.

#### Scenario: CD
- **WHEN** um cliente compra um CD de 1299 cêntimos com portes de 400 cêntimos
- **THEN** a encomenda e o pagamento são de 1699 cêntimos

#### Scenario: Preço alterado no browser
- **WHEN** o pedido traz um preço inventado
- **THEN** o servidor ignora-o

### Requirement: Carrinho válido
O sistema MUST aceitar apenas produtos ativos e quantidades inteiras de 1 a 20, e somar linhas repetidas antes de validar.

#### Scenario: Quantidade negativa
- **WHEN** o pedido traz quantidade -1 ou 1,5
- **THEN** é recusado sem criar encomenda nem pagamento

#### Scenario: Produto mudou
- **WHEN** um produto do carrinho foi desativado ou mudou de preço
- **THEN** o cliente vê a mudança antes de pagar

### Requirement: Encomendas só pelo checkout
O sistema MUST criar encomendas apenas pelo checkout, ligadas ao cliente com sessão e no estado pendente.

#### Scenario: Encomenda falsa
- **WHEN** alguém tenta criar uma encomenda paga ou juntar-lhe um artigo diretamente
- **THEN** a rota não existe e nada é gravado

#### Scenario: Visitante sem sessão
- **WHEN** um visitante sem sessão tenta pagar
- **THEN** é convidado a entrar e mantém o carrinho

### Requirement: Encomendas privadas
O sistema MUST mostrar uma encomenda apenas ao cliente que a fez e aos administradores.

#### Scenario: Encomenda de outra pessoa
- **WHEN** um cliente abre a encomenda de outro
- **THEN** recebe 404

### Requirement: Portes definidos
O sistema SHALL aplicar a tabela de portes do país de entrega e mostrar o valor antes do pagamento.

#### Scenario: País sem preço
- **WHEN** o país não tem portes definidos
- **THEN** a compra de artigos físicos para esse país fica indisponível

#### Scenario: Só digital
- **WHEN** o carrinho só tem artigos digitais
- **THEN** os portes são zero e a morada não é pedida

### Requirement: Estado de pagamento de confiança
O sistema MUST marcar uma encomenda como paga apenas após confirmação assinada do Stripe com o mesmo pagamento, valor e moeda.

#### Scenario: Confirmação repetida
- **WHEN** o Stripe envia duas vezes o mesmo aviso
- **THEN** a encomenda e o stock mudam só uma vez

#### Scenario: Primeira tentativa falha
- **WHEN** uma tentativa falha e a seguinte tem êxito no mesmo pagamento
- **THEN** a encomenda fica paga

#### Scenario: Multibanco
- **WHEN** o cliente recebe uma referência Multibanco
- **THEN** a página mostra pagamento pendente e atualiza quando for confirmado

### Requirement: Stock correto
O sistema MUST reservar stock ao criar a encomenda e devolvê-lo uma só vez se o pagamento expirar ou for cancelado.

#### Scenario: Último artigo
- **WHEN** dois clientes tentam comprar a última unidade ao mesmo tempo
- **THEN** só um consegue

#### Scenario: Pagamento abandonado
- **WHEN** o prazo da reserva termina e o pagamento foi cancelado no Stripe
- **THEN** a unidade volta ao stock

### Requirement: Repetir sem duplicar
O sistema MUST devolver a mesma encomenda e o mesmo pagamento quando o cliente repete o mesmo pedido de checkout.

#### Scenario: Duplo clique
- **WHEN** o cliente clica duas vezes em pagar
- **THEN** existe uma só encomenda e um só pagamento

### Requirement: Confirmação fiel
O sistema SHALL mostrar os valores da encomenda e só esvaziar o carrinho depois de o pagamento ser aceite ou ficar em processamento.

#### Scenario: Linha da encomenda
- **WHEN** o cliente abre a confirmação
- **THEN** vê o preço por unidade e o total da linha como valores em euros

### Requirement: Histórico protegido
O sistema MUST conservar as linhas das encomendas quando um produto deixa de ser vendido.

#### Scenario: Apagar produto vendido
- **WHEN** um administrador tenta apagar um produto com vendas
- **THEN** o produto fica inativo e o histórico mantém-se

### Requirement: Abertura controlada
O sistema MUST manter a compra fechada até o responsável a ativar, e SHALL continuar a mostrar o catálogo.

#### Scenario: Loja fechada
- **WHEN** a compra não está ativa
- **THEN** os produtos são visíveis, o servidor recusa checkout e continua a receber avisos do Stripe
