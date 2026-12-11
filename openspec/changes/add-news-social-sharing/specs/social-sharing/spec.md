# Spec Delta

## Purpose

Leva as notícias da banda às redes sociais com um clique, com textos e imagens preparados para cada rede e idioma, tanto para os visitantes como para a banda publicar nas páginas oficiais.

## ADDED Requirements

### Requirement: Botões de partilha nas notícias
O sistema SHALL mostrar em cada notícia, na página da notícia e em cada cartão da lista, botões para Facebook, X, LinkedIn, Instagram e copiar endereço, e no telemóvel também o menu de partilha do aparelho. Os botões MUST ser ligações simples, sem programas das redes sociais carregados no site.

#### Scenario: Partilha sem consentimento
- **WHEN** um visitante que recusou serviços externos abre uma notícia e carrega num botão de partilha
- **THEN** a partilha funciona, e antes do clique o site não fez nenhum pedido a Facebook, X, LinkedIn ou Instagram

#### Scenario: Acessibilidade dos botões
- **WHEN** um leitor de ecrã percorre os botões de partilha
- **THEN** cada botão anuncia a rede e a ação no idioma da página, e todos funcionam só com o teclado

### Requirement: Texto pronto para o X
O sistema SHALL abrir o X com o texto preparado da notícia, as hashtags e o endereço já escritos, no idioma da página, sem passar de 280 caracteres contando o endereço como 23.

#### Scenario: Partilha no X
- **WHEN** o visitante carrega no botão do X numa notícia em inglês
- **THEN** abre o compositor do X com o texto inglês, as hashtags e o endereço da notícia, e o total conta no máximo 280 caracteres

### Requirement: Facebook e LinkedIn com texto copiado
O sistema SHALL, ao carregar em Facebook ou LinkedIn, copiar o texto preparado para essa rede e mostrar uma janela com o texto, a confirmação da cópia e como colar (Ctrl+V no computador, toque longo e Colar no telemóvel), com um botão que abre a partilha da rede com o endereço da notícia.

#### Scenario: Partilha no LinkedIn
- **WHEN** o visitante carrega no botão do LinkedIn
- **THEN** o texto do LinkedIn fica copiado, a janela mostra "Texto copiado. Cola-o na publicação." e as instruções, e o botão "Abrir o LinkedIn" abre a partilha do LinkedIn com o endereço da notícia

#### Scenario: Cópia bloqueada
- **WHEN** o browser não deixa copiar
- **THEN** a janela avisa e mostra o texto selecionável para copiar à mão, e a partilha abre na mesma pelo botão

#### Scenario: Fechar a janela
- **WHEN** o visitante fecha a janela com Esc ou com o botão de fechar
- **THEN** a janela fecha sem abrir a rede, e o foco volta ao botão que a abriu

### Requirement: Partilha para o Instagram
O sistema SHALL preparar para o Instagram uma imagem 1080×1350 e uma 1080×1920 com a foto, o título e o logótipo, e o texto preparado. No telemóvel MUST abrir o menu de partilha com a imagem e o texto; onde isso não exista, MUST descarregar a imagem e copiar o texto.

#### Scenario: Telemóvel Android
- **WHEN** o visitante carrega em Instagram num telemóvel que partilha ficheiros
- **THEN** abre o menu de partilha do telefone com a imagem 1080×1350, e o texto do Instagram fica copiado

#### Scenario: Computador
- **WHEN** o visitante carrega em Instagram num computador
- **THEN** a imagem 1080×1350 é descarregada, o texto fica copiado e o aviso explica que se publica pela app do Instagram

#### Scenario: Notícia sem foto
- **WHEN** a notícia não tem imagens
- **THEN** a imagem usa a foto da banda por omissão, com o título e o logótipo

### Requirement: Imagem de partilha escolhida
O sistema SHALL usar como imagem de partilha a foto que o administrador escolheu entre as fotos da notícia, a primeira foto quando não houver escolha, a miniatura do primeiro vídeo do YouTube com o símbolo ▶ quando não houver fotos, e a foto da banda por omissão quando não houver nenhuma.

#### Scenario: Foto escolhida
- **WHEN** o administrador marca a terceira foto como imagem de partilha
- **THEN** a pré-visualização e as imagens geradas passam a usar essa foto

#### Scenario: Notícia só com vídeo
- **WHEN** a notícia não tem fotos e tem um vídeo do YouTube
- **THEN** a imagem de partilha é a miniatura desse vídeo, com o símbolo ▶ e o título

#### Scenario: Foto escolhida apagada
- **WHEN** o administrador retira da notícia a foto que estava escolhida
- **THEN** a imagem de partilha volta a ser a primeira foto que resta

### Requirement: Partilhar o vídeo
O sistema SHALL mostrar, nas notícias com vídeo do YouTube, um botão "Partilhar o vídeo" no site e no kit, que partilha o endereço do vídeo no Facebook, X e LinkedIn com o texto preparado e o endereço da notícia no texto.

#### Scenario: Vídeo no X
- **WHEN** o visitante carrega em "Partilhar o vídeo" e escolhe o X
- **THEN** o compositor abre com o texto, o endereço do vídeo do YouTube e o endereço da notícia, dentro dos 280 caracteres

#### Scenario: Notícia sem vídeo
- **WHEN** a notícia não tem vídeos
- **THEN** o botão "Partilhar o vídeo" não aparece

### Requirement: Carrossel para o Instagram
O sistema SHALL preparar todas as fotos da notícia, até 10 e começando pela imagem de partilha, no formato 1080×1350. No telemóvel MUST partilhá-las juntas quando o aparelho aceita vários ficheiros; no painel MUST permitir descarregá-las num ficheiro .zip.

#### Scenario: Carrossel no telemóvel
- **WHEN** o visitante carrega em Instagram numa notícia com 4 fotos, num telemóvel que partilha vários ficheiros
- **THEN** o menu de partilha recebe 4 imagens 1080×1350, com a imagem de partilha em primeiro lugar

#### Scenario: Aparelho que só aceita um ficheiro
- **WHEN** o aparelho não aceita vários ficheiros
- **THEN** partilha só a imagem de partilha, e o aviso explica que as restantes estão no site

#### Scenario: Descarga no painel
- **WHEN** o administrador carrega em "Descarregar carrossel" numa notícia com 12 fotos
- **THEN** recebe um .zip com 10 imagens 1080×1350, numeradas pela ordem da notícia

### Requirement: Vídeo no Instagram
O sistema SHALL, nas notícias com vídeo, escrever o texto do Instagram a convidar a ver o vídeo completo pelo link da bio, e SHALL avisar no kit que o vídeo se publica como Reel a partir do ficheiro original. O sistema MUST NOT descarregar vídeos do YouTube.

#### Scenario: Kit de uma notícia com vídeo
- **WHEN** o administrador abre o separador Instagram de uma notícia com vídeo
- **THEN** o texto menciona o link da bio, e aparece o aviso sobre publicar o vídeo como Reel

### Requirement: Textos por rede e idioma
O sistema SHALL guardar, para cada notícia, um texto de partilha por rede (Facebook, X, Instagram e LinkedIn) e por idioma (pt, en, fr, es, de), com título, resumo, chamada para ação e hashtags, respeitando o tom e os limites de cada rede.

#### Scenario: Limites das redes
- **WHEN** os textos de uma notícia são gerados ou editados
- **THEN** o texto do X cabe em 280 caracteres com o endereço, o do Instagram tem no máximo 2200 caracteres e 15 hashtags, e o do LinkedIn e o do Facebook têm no máximo 1300 caracteres

#### Scenario: Idioma sem tradução
- **WHEN** a notícia não tem tradução num idioma
- **THEN** o texto desse idioma é escrito nesse idioma a partir da versão portuguesa

### Requirement: Geração por IA ao gravar
O sistema SHALL pedir à IA os textos de partilha quando o administrador cria ou altera o título ou o conteúdo de uma notícia, um idioma de cada vez, mostrando o progresso, e SHALL permitir gerar de novo um idioma.

#### Scenario: Notícia nova
- **WHEN** o administrador grava uma notícia nova
- **THEN** o painel mostra o progresso dos 5 idiomas e, no fim, o kit de partilha com os textos preenchidos

#### Scenario: Edições manuais protegidas
- **WHEN** o administrador editou à mão um texto e depois altera só as imagens da notícia
- **THEN** os textos não são gerados de novo e a edição manual mantém-se

#### Scenario: Pedido sem sessão de administrador
- **WHEN** alguém sem sessão de administrador pede a geração de textos
- **THEN** o pedido é recusado e nada é enviado à IA

### Requirement: Textos de recurso
O sistema SHALL partilhar sempre com um texto válido: quando não houver texto gerado ou a IA falhar, MUST montar o texto a partir do título, do início da notícia e das hashtags da banda, dentro dos limites de cada rede.

#### Scenario: IA indisponível
- **WHEN** a IA não está configurada ou responde com erro
- **THEN** a notícia grava-se na mesma, o painel avisa que foram usados textos simples, e os botões de partilha funcionam

### Requirement: Kit de partilha no painel
O sistema SHALL mostrar ao administrador, em cada notícia, os textos de cada rede e idioma, editáveis, com contador de caracteres, botão de copiar e as imagens 1200×630, 1080×1350 e 1080×1920 para descarregar.

#### Scenario: Publicar na página da banda
- **WHEN** o administrador abre o kit de uma notícia, escolhe Instagram em português e carrega em copiar e descarregar
- **THEN** obtém o texto pronto a colar e a imagem 1080×1350

#### Scenario: Texto acima do limite
- **WHEN** o administrador edita um texto e passa o limite da rede
- **THEN** o contador fica vermelho e o painel não grava até o texto caber

### Requirement: Custos da IA controlados
O sistema MUST limitar os pedidos de geração a 30 por hora por administrador e MUST NOT enviar à IA dados de clientes, contas ou encomendas.

#### Scenario: Muitos pedidos
- **WHEN** um administrador passa 30 gerações numa hora
- **THEN** os pedidos seguintes são recusados com uma mensagem clara até a hora passar

### Requirement: Notícias antigas
O sistema SHALL ter um comando de manutenção que gera os textos das notícias que ainda não os têm, sem alterar textos editados à mão.

#### Scenario: Primeira geração
- **WHEN** o comando corre sobre a base com notícias antigas
- **THEN** cada notícia sem textos fica com os 5 idiomas preenchidos, e as que já tinham textos não mudam
