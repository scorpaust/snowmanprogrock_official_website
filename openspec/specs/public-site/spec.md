# public-site Specification

## Purpose

Dá aos visitantes um site bonito, rápido, acessível e em cinco idiomas, que respeita a sua privacidade.

## Requirements

### Requirement: Aspeto coerente
O sistema SHALL usar em todas as páginas públicas o mesmo estilo escuro com preto e roxo, os mesmos espaços, letras e estados dos botões.

#### Scenario: Ecrãs
- **WHEN** cada página abre a 360, 768 e 1440 píxeis de largura
- **THEN** não há texto cortado, sobreposição nem deslocamento lateral

### Requirement: Início útil
O sistema SHALL mostrar na página inicial a música, as notícias, os concertos e a loja, com um botão principal que leva à música.

#### Scenario: Sem concertos futuros
- **WHEN** não existem concertos futuros
- **THEN** a página mostra concertos anteriores ou um convite para contactar a banda, sem zona vazia

#### Scenario: Fundo
- **WHEN** o vídeo de fundo não é permitido ou o visitante prefere menos movimento
- **THEN** vê uma imagem parada

### Requirement: Estados claros
O sistema SHALL distinguir carregamento, erro e falta de conteúdo em todas as páginas que pedem dados.

#### Scenario: Erro na API
- **WHEN** os dados não podem ser carregados
- **THEN** o visitante vê um erro com opção de tentar de novo

#### Scenario: Imagem em falta
- **WHEN** uma imagem não existe
- **THEN** aparece uma imagem própria da banda e não uma foto de terceiros

### Requirement: Cinco idiomas completos
O sistema SHALL mostrar toda a interface pública no idioma escolhido entre português, inglês, francês, espanhol e alemão.

#### Scenario: Checkout em inglês
- **WHEN** o visitante usa o checkout em inglês
- **THEN** não vê texto da interface em português

#### Scenario: Conteúdo sem tradução
- **WHEN** falta a tradução de um texto
- **THEN** vê a versão portuguesa

### Requirement: Endereços mantidos
O sistema MUST manter os endereços públicos atuais das páginas, notícias e produtos.

#### Scenario: Ligação antiga
- **WHEN** alguém abre uma ligação antiga para uma notícia importada
- **THEN** vê essa notícia

### Requirement: Acessibilidade
O sistema SHALL cumprir WCAG 2.2 nível AA nas páginas públicas.

#### Scenario: Teclado
- **WHEN** um visitante usa só o teclado
- **THEN** chega a todos os controlos, vê onde está e pode fechar menus e janelas

### Requirement: Velocidade
O sistema SHALL ter no Lighthouse móvel pelo menos 85 em desempenho e 95 em acessibilidade nas páginas inicial, galeria e loja.

#### Scenario: Página inicial
- **WHEN** o teste corre sobre o site publicado sem consentimento para serviços externos
- **THEN** as duas metas são cumpridas e o código do painel não é descarregado

### Requirement: Pesquisa e partilha
O sistema SHALL dar a cada página pública um título, uma descrição e um endereço principal, e SHALL publicar mapa do site e robots.

#### Scenario: Partilha de notícia
- **WHEN** uma rede social lê o endereço de uma notícia sem correr JavaScript
- **THEN** recebe o título e a imagem dessa notícia

#### Scenario: Página inexistente
- **WHEN** um endereço não existe
- **THEN** recebe uma página 404 traduzida com estado HTTP 404

### Requirement: Consentimento
O sistema MUST NOT carregar Google Analytics, YouTube ou Spotify antes de o visitante aceitar, e MUST permitir mudar a escolha.

#### Scenario: Recusa
- **WHEN** o visitante recusa
- **THEN** nenhum pedido é feito a esses serviços e o site continua utilizável

### Requirement: Informação legal
O sistema SHALL ter páginas de privacidade e condições de venda acessíveis pelo rodapé.

#### Scenario: Antes de vender
- **WHEN** o responsável ainda não aprovou os textos legais
- **THEN** a compra continua fechada

### Requirement: Atualizações visíveis
O sistema MUST mostrar a versão nova depois de uma publicação e MUST NOT guardar no browser dados da API, do painel ou da área de cliente para uso sem rede.

#### Scenario: Nova versão
- **WHEN** um visitante com a versão antiga abre o site após uma publicação
- **THEN** recebe a versão nova sem ciclo de recarregamentos
