# access-control Specification

## Purpose

Define quem pode entrar e o que cada pessoa pode ver ou alterar, para proteger o painel, os clientes e os seus dados.

## Requirements

### Requirement: Sem palavras-passe no código
O sistema MUST NOT ter contas ou palavras-passe predefinidas, nem criar a primeira conta por uma página pública.

#### Scenario: Palavra-passe antiga
- **WHEN** alguém usa a palavra-passe antiga do administrador no site novo
- **THEN** a entrada é recusada

#### Scenario: Primeira conta
- **WHEN** o responsável executa o comando local de administração
- **THEN** pode definir a conta e a nova palavra-passe sem as guardar no código

### Requirement: Permissões atuais
O sistema MUST confirmar em cada pedido do painel que a conta existe, está ativa e tem o papel necessário.

#### Scenario: Conta desativada
- **WHEN** um administrador desativa um editor com sessão aberta
- **THEN** o pedido seguinte desse editor é recusado

#### Scenario: Editor
- **WHEN** um editor tenta gerir produtos, encomendas, comentários ou utilizadores
- **THEN** recebe 403

### Requirement: Último administrador protegido
O sistema MUST impedir que o último administrador ativo seja apagado, desativado ou perca o papel.

#### Scenario: Remover o último
- **WHEN** alguém tenta desativar o único administrador ativo
- **THEN** a alteração é recusada

### Requirement: Dados de conta reservados
O sistema MUST NOT enviar palavras-passe, mesmo cifradas, nem as escrever nos registos do servidor.

#### Scenario: Lista de utilizadores
- **WHEN** um administrador abre a lista
- **THEN** a resposta não contém o campo da palavra-passe

### Requirement: Sessões e tentativas
O sistema MUST terminar a sessão no servidor ao sair, limitar tentativas de entrada e recusar alterações vindas de outros sites.

#### Scenario: Sair
- **WHEN** um cliente ou membro da equipa sai
- **THEN** o cookie antigo deixa de dar acesso

#### Scenario: Muitas tentativas
- **WHEN** um endereço falha a entrada 10 vezes em 15 minutos
- **THEN** recebe 429 até o período passar

#### Scenario: Outro site
- **WHEN** um pedido de alteração traz outra origem
- **THEN** recebe 403
