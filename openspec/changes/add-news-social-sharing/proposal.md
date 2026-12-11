# Proposta

## Porquê

As notícias são a forma principal de a banda anunciar concertos e lançamentos, mas hoje não há forma prática de as levar para as redes sociais. Quem quer partilhar copia o endereço à mão, e a banda escreve de raiz um texto para cada rede, em cada idioma. Queremos que cada notícia chegue ao Facebook, X, Instagram e LinkedIn com um clique e com um texto já pensado para cada rede: título forte, resumo que dá vontade de ler e hashtags certas.

## O que muda

- **Botões de partilha em todas as notícias**, na página da notícia e na lista: Facebook, X, LinkedIn, Instagram, copiar endereço e, no telemóvel, o menu de partilha do próprio telefone. São ligações simples, sem programas das redes sociais no site, por isso não precisam de consentimento.
- **Textos prontos para cada rede e idioma.** Ao gravar uma notícia, o painel pede à IA (Claude, da Anthropic) um texto para cada rede, nos 5 idiomas. Cada texto tem título, resumo chamativo, chamada para ação e hashtags, adaptados ao tom e aos limites da rede. Os textos ficam guardados e o administrador pode revê-los, alterá-los ou gerá-los de novo.
- **Partilha com o melhor que cada rede permite:**
  - **X:** abre com o texto, as hashtags e o endereço já escritos.
  - **Facebook e LinkedIn:** só aceitam o endereço. A pré-visualização (título, resumo e imagem) passa a vir dos textos preparados, e o texto sugerido fica copiado, pronto a colar.
  - **Instagram:** não tem ligação de partilha. No telemóvel, abre o menu de partilha com a imagem já no formato do Instagram e o texto copiado. No computador, descarrega a imagem e copia o texto.
- **Imagens no formato de cada rede**, criadas a partir da foto da notícia com o logótipo e o título:
  - 1200×630 para a pré-visualização das ligações;
  - 1080×1350 para o feed do Instagram;
  - 1080×1920 para as histórias.
- **Fotos e vídeos da notícia:**
  - o administrador escolhe qual das fotos aparece na pré-visualização;
  - uma notícia só com vídeo usa a miniatura do vídeo do YouTube, com o símbolo ▶;
  - quando há vídeo, o botão "Partilhar o vídeo" partilha o link do YouTube, que o Facebook, o LinkedIn e o X mostram a tocar, com o texto preparado e o link da notícia;
  - para o Instagram, todas as fotos (até 10) seguem no formato 1080×1350 como carrossel: partilhadas juntas no telemóvel, ou descarregadas num .zip no painel;
  - quando há vídeo, o texto do Instagram remete para o link da bio, e o painel lembra que o vídeo se publica como Reel a partir do ficheiro original.
- **Kit de partilha no painel.** Em cada notícia, a banda vê os textos de cada rede e idioma, com contador de caracteres, botão de copiar e as imagens para descarregar, prontos a publicar nas páginas oficiais.
- **Pré-visualização no idioma certo.** O endereço partilhado indica o idioma, para que a pré-visualização apareça nesse idioma mesmo quando dois idiomas usam o mesmo endereço (por exemplo, `/noticias` em português e espanhol).
- **Sem IA, continua a funcionar.** Se a IA não estiver configurada ou falhar, usa-se um texto montado a partir do título e do início da notícia, com as hashtags da banda.
- **Notícias antigas.** Um comando gera os textos de todas as notícias que já existem.

Fica de fora a publicação automática nas páginas da banda. Isso exige apps aprovadas pela Meta e pelo LinkedIn e será uma mudança à parte.

## Capacidades

### Capacidades novas
- `social-sharing`: partilha das notícias nas redes sociais (botões, imagens por formato, kit de partilha no painel) e textos por rede e idioma, gerados por IA e editáveis.

### Capacidades alteradas
- `public-site`: no requisito "Pesquisa e partilha", a pré-visualização de uma notícia passa a usar o texto preparado para as redes, a imagem escolhida para a partilha (ou a miniatura do vídeo) no formato 1200×630, e o idioma indicado no endereço partilhado.

## Impacto

- **Base de dados:** uma migração nova acrescenta às notícias:
  - os textos de partilha por idioma e rede, e a data em que foram gerados;
  - a imagem escolhida para a partilha.
- **Servidor:**
  - uma rota de administração gera os textos de um idioma de cada vez, para caber no limite de 60 segundos das funções;
  - outra rota grava as edições do administrador;
  - a API pública das notícias passa a devolver os textos de partilha.
- **Função de pré-visualização** (`netlify/edge-functions/meta.ts` e `client/src/lib/meta-html.ts`): usa os textos de partilha, a imagem 1200×630 e o parâmetro de idioma.
- **Site:** um componente de partilha em `NewsDetail` e `News`, e um gerador de imagens no browser (canvas) para os formatos do Instagram.
- **Painel:** em `NewsManagement`, a secção "Kit de partilha", e a geração automática dos textos depois de gravar uma notícia.
- **Dependências novas:** `@anthropic-ai/sdk` e uma biblioteca pequena para criar o .zip no browser (`fflate`).
- **Imagens do YouTube:** o `netlify.toml` passa a deixar a Image CDN servir as miniaturas do YouTube (`i.ytimg.com`), para que possam ser usadas no canvas e na pré-visualização.
- **Variável nova:** `ANTHROPIC_API_KEY` no Netlify (produção e páginas de teste).
- **Custo:** cerca de 20 cêntimos de IA por notícia. Só o administrador pode gerar textos, e há um limite de pedidos.
- **Traduções:** botões, avisos e textos do painel nos 5 idiomas.
