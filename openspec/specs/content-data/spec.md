# content-data Specification

## Purpose

Protege o conteúdo da banda durante a mudança e garante que o site nunca apaga nem recria dados por conta própria.

## Requirements

### Requirement: Importação completa
A importação MUST conservar os registos, identificadores, datas e textos em cinco idiomas das tabelas do site.

#### Scenario: Contagem após importar
- **WHEN** o ficheiro SQL é importado numa base vazia
- **THEN** existem 5 membros, 1 biografia, 2 categorias, 1 contacto, 1 evento, 13 itens de galeria, 3 notícias, 5 produtos, 1 configuração Spotify e 1 utilizador

#### Scenario: Dados internos do Replit
- **WHEN** a importação termina
- **THEN** não foram importadas sessões, a marca de versão dos dados nem tabelas internas do Replit

### Requirement: Importação segura
A importação MUST ser total ou nula e MUST recusar uma base que já tenha conteúdo.

#### Scenario: Erro a meio
- **WHEN** um registo falha
- **THEN** nenhum registo fica gravado

#### Scenario: Segunda execução
- **WHEN** a importação é repetida numa base com conteúdo
- **THEN** termina com erro sem alterar dados

### Requirement: Arranque sem alterar dados
O sistema MUST NOT criar, repor ou apagar conteúdo ou contas ao arrancar ou quando alguém tenta entrar.

#### Scenario: Conteúdo apagado de propósito
- **WHEN** a equipa apaga um evento e o site é publicado de novo
- **THEN** o evento continua apagado

### Requirement: Dados privados fora do repositório
O sistema MUST manter o ficheiro SQL, os ficheiros descarregados e as chaves fora do Git e do site publicado.

#### Scenario: Pedido público da cópia
- **WHEN** alguém abre `/backup_base_dados.sql` no site
- **THEN** não recebe o ficheiro
