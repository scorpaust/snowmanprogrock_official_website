# site-hosting Specification

## Purpose

Garante que o site é publicado no Netlify, sem depender do Replit, e que responde no domínio da banda com ligação segura.

## Requirements

### Requirement: Publicação sem Replit
O sistema MUST instalar, compilar e funcionar sem serviços, pacotes ou endereços do Replit.

#### Scenario: Instalação limpa
- **WHEN** alguém instala e compila o projeto fora do Replit
- **THEN** os dois passos terminam sem erros

### Requirement: Páginas abrem por endereço direto
O sistema SHALL abrir qualquer página pública ou do painel quando o visitante entra pelo seu endereço ou a recarrega.

#### Scenario: Entrada direta
- **WHEN** um visitante abre diretamente `/noticias`
- **THEN** vê a página de notícias

#### Scenario: Rota de API inexistente
- **WHEN** um pedido usa uma rota `/api/` que não existe
- **THEN** recebe 404 em JSON, e não a página inicial

### Requirement: Configuração em falta
O sistema MUST manter o conteúdo público disponível quando faltar a configuração de pagamentos.

#### Scenario: Stripe por configurar
- **WHEN** as chaves Stripe não existem
- **THEN** as páginas públicas funcionam e a compra aparece indisponível

### Requirement: Pré-visualizações isoladas
O sistema MUST impedir que uma pré-visualização altere os dados de produção ou cobre dinheiro real.

#### Scenario: Teste numa pré-visualização
- **WHEN** alguém cria uma encomenda numa pré-visualização
- **THEN** a produção não muda e só são usadas chaves Stripe de teste

### Requirement: Domínio principal seguro
O sistema SHALL usar `https://www.snowmanprogrock.com` como endereço principal e redirecionar as outras formas do domínio.

#### Scenario: Domínio sem www
- **WHEN** um visitante abre `http://snowmanprogrock.com/noticias`
- **THEN** chega a `https://www.snowmanprogrock.com/noticias`

#### Scenario: Email do domínio
- **WHEN** o domínio passa para o Netlify
- **THEN** os registos MX e TXT existentes continuam iguais
