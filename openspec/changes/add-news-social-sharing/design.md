# Design

## Contexto

- As notícias têm título e conteúdo em 5 idiomas: o português é obrigatório e os outros são opcionais, com até 800 caracteres. Têm também imagens (`/objects/uploads/...`) e vídeos.
- As rotas `POST /api/news` e `PATCH /api/news/:id` usam `requireAuth`, ou seja, a equipa do painel.
- A pré-visualização para as redes vem da edge function `meta.ts`, que chama `resolveMeta`:
  - o título e a descrição saem do conteúdo da notícia;
  - a imagem é a primeira, com 1200 de largura mas sem formato fixo;
  - o idioma vem do caminho, e caminhos partilhados por dois idiomas (`/noticias` é pt e es) ficam em português.
- A API corre numa função síncrona do Netlify, com limite de 60 segundos. O plano do Netlify é o grátis antigo (legado), que não tem funções de longa duração (*background functions*).
- O projeto usa zod 3 e drizzle-zod 0.7. O zod 4 não serve, por incompatibilidade com o drizzle-zod.
- Não há SDK da Anthropic no projeto.
- Já existe um limitador de pedidos no Postgres (`takeHit` em `server/security.ts`).

O que cada rede deixa fazer a partir de um site:

| Rede | O que aceita |
|---|---|
| X | `https://x.com/intent/tweet` com `text` e `url` (o `text` com as hashtags incluídas) |
| Facebook | `https://www.facebook.com/sharer/sharer.php?u=` só com o endereço. O parâmetro `quote` foi retirado. O `hashtag` só funciona no Share Dialog, que obriga a ter uma app do Facebook |
| LinkedIn | `https://www.linkedin.com/sharing/share-offsite/?url=` só com o endereço |
| Instagram | Não tem ligação de partilha na web |

## Objetivos e não objetivos

**Objetivos:**
- Botões de partilha sem nenhum programa de terceiros carregado, por isso sem consentimento.
- Textos gerados por IA, guardados e editáveis, com recurso determinístico quando a IA falha.
- Cada pedido do servidor acaba bem dentro dos 60 segundos.
- Imagens geradas no browser, sem serviços de imagem novos no servidor.

**Não objetivos:**
- Publicar sozinho nas páginas da banda.
- Contar partilhas ou mostrar estatísticas das redes.
- Partilhar eventos e produtos. Fica para depois, mas o componente pode ser reaproveitado.

## Decisões

### 1. Textos guardados numa coluna JSONB da notícia
Migração `0007_news_share`: `news.share_copy jsonb` e `news.share_copy_updated_at timestamp`. A forma é:
- `{ [lang]: { [platform]: { text, hashtags[], edited } } }`, com `lang` ∈ pt, en, fr, es, de e `platform` ∈ facebook, x, instagram, linkedin;
- `meta: { title, description }` por idioma, para a pré-visualização.

Validada com zod (`shareCopySchema`).

A mesma migração acrescenta `news.share_image text` (opcional). Tem de ser uma das `images` da notícia, e é validada ao gravar. Se ficar vazia ou deixar de existir, usa-se a regra da decisão 7.

*Alternativa:* uma tabela `news_share` com uma linha por idioma e rede. Não foi escolhida porque os textos são sempre lidos e escritos juntos com a notícia, e a coluna evita junções na API pública e na edge function.

### 2. Um pedido à IA por idioma, chamado pelo painel
`POST /api/admin/news/:id/share-copy/:lang` gera as 4 redes de um idioma e grava-as. Depois de gravar a notícia, o painel faz os 5 pedidos (2 de cada vez) e mostra o progresso.

Os textos com `edited: true` são mantidos: a resposta da IA só substitui os que não foram editados. A geração corre quando o título ou o conteúdo mudam, comparando com a impressão digital (hash) guardada em `share_copy.source`. Se só mudarem as imagens, não se gera nada.

*Alternativas:*
- Uma função de longa duração do Netlify: o plano legado não a tem.
- Os 5 idiomas num só pedido: arrisca passar os 60 segundos.
- Gerar no servidor durante o `PATCH`: atrasaria a gravação e falharia por tempo.

### 3. Modelo e chamada à IA
- SDK oficial `@anthropic-ai/sdk`, com o modelo `claude-opus-5-5` e `output_config.effort: "low"`. É uma tarefa curta de escrita: o esforço baixo reduz o tempo e o custo, e a qualidade continua boa.
- Saída estruturada com `output_config.format`, usando um JSON Schema escrito à mão. A resposta é validada com o zod 3 do projeto.
- Limites: `max_tokens` 8000 e `timeout` 45 s no cliente.
- `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`), para que uma recusa por engano volte a correr noutro modelo.
- O prompt do sistema fixa:
  - o tom de cada rede;
  - os limites de caracteres;
  - as hashtags base da banda (`#Snowman #ProgRock #RockProgressivo`, mais as do idioma);
  - que a resposta seja escrita no idioma pedido;
  - que não se inventem datas nem factos que não estejam na notícia.
- O pedido leva só o título, o conteúdo e a data da notícia, sem dados de clientes. O prompt do sistema é fixo, para aproveitar a cache.

*Alternativa:* usar `zodOutputFormat`. Pode exigir o zod 4, por isso só se usa se funcionar com o zod 3. Fica verificado na tarefa 2.1.

### 4. Limites validados no servidor, não só no prompt
Depois da IA, o servidor valida e corta: X ≤ 280 contando o endereço como 23; Instagram ≤ 2200 e ≤ 15 hashtags; Facebook e LinkedIn ≤ 1300. A mesma função (`fitShareCopy`) serve de recurso sem IA (`fallbackShareCopy`) e valida as edições manuais. É código partilhado em `shared/`, usado pelo cliente e pelo servidor.

### 5. Botões como ligações simples
O componente `ShareBar` monta as ligações:
- X: `x.com/intent/tweet?text=…&url=…`;
- Facebook: `facebook.com/sharer/sharer.php?u=…`;
- LinkedIn: `linkedin.com/sharing/share-offsite/?url=…`.

Abrem num separador novo com `rel="noopener noreferrer"`. Antes de abrir o Facebook e o LinkedIn, copia o texto com `navigator.clipboard.writeText`. Não carrega SDKs nem pixels, por isso não toca no consentimento.

O endereço partilhado leva `?lang=<idioma>` e as marcas `utm_source=<rede>&utm_medium=social`.

### 6. Imagens geradas num canvas no browser
`renderShareImage(news, format)` desenha:
- a foto, pela Image CDN do Netlify no tamanho certo e na mesma origem, para o canvas não ficar bloqueado;
- um gradiente escuro;
- o título com as letras do site;
- o logótipo.

Exporta em JPEG com qualidade 0,9. Formatos: 1200×630, 1080×1350 e 1080×1920.

No Instagram usa-se `navigator.canShare({ files })`. Se não existir, a imagem é descarregada.

*Alternativa:* gerar as imagens no servidor. O `sharp` não funciona no Netlify (já visto na migração) e mais funções aumentam o custo.

### 7. Fotos e vídeos
- **Imagem de partilha.** `shareImageFor(news)`, em `shared/`, escolhe por esta ordem:
  - `share_image`, se ainda estiver nas `images`;
  - a primeira de `images`;
  - `https://i.ytimg.com/vi/<id>/hqdefault.jpg` do primeiro vídeo do YouTube;
  - `/social-preview.jpg`.

  É usada pela pré-visualização, pelo canvas e pela capa do carrossel. A `hqdefault` existe sempre; a `maxresdefault` falta em vídeos antigos.
- **Miniaturas do YouTube.** O `netlify.toml` ganha `[images] remote_images = ["https://i\\.ytimg\\.com/vi/.*"]`. A miniatura passa pela Image CDN na mesma origem, o que evita bloquear o canvas e corta-a para 1200×630. O símbolo ▶ é desenhado no canvas. Na pré-visualização das redes, as próprias redes não o desenham: aceita-se, porque a imagem do YouTube já é reconhecível.
- **Partilhar o vídeo.** As mesmas ligações da decisão 5, mas com `url` igual ao endereço do YouTube e o endereço da notícia no texto (X) ou no texto copiado (Facebook e LinkedIn). Só se usam vídeos cujo id é reconhecido pela expressão já usada em `NewsDetail`.
- **Carrossel.** O canvas gera até 10 imagens 1080×1350, começando pela imagem de partilha, só com o título na primeira e o logótipo em todas.
  - No telemóvel: `navigator.canShare({ files })` com todas. Se recusar, só a primeira.
  - No painel: `fflate` cria o .zip no browser (`snowman-<data>-1.jpg`…), sem passar pelo servidor nem pelo limite de 6 MB das funções.

  *Alternativa:* criar o .zip no servidor, que esbarra no limite de resposta e no `sharp`.
- **Vídeo no Instagram.** O prompt da IA recebe `hasVideo`. O texto do Instagram leva "vídeo completo no link da bio", e o `fallbackShareCopy` faz o mesmo. O site nunca descarrega vídeos do YouTube, por causa das regras do YouTube.

### 8. Pré-visualização com textos e idioma do endereço
`resolveMeta` passa a receber os parâmetros do endereço:
- `lang` escolhe o idioma, entre os que o caminho aceita;
- o título e a descrição vêm de `share_copy[lang].meta` quando existe, ou do conteúdo, como hoje;
- a imagem passa a ser a `shareImageFor(news)`, com `&w=1200&h=630&fit=cover`.

O endereço principal (`canonical`) continua sem parâmetros.

A pré-visualização usa a foto cortada pela Image CDN, sem o título por cima. As redes já mostram o título ao lado, e assim a pré-visualização não depende do canvas.

## Riscos e compromissos

- [As redes mudam os parâmetros de partilha] → As ligações ficam num só ficheiro, com testes que verificam o formato, e os botões degradam para "copiar endereço".
- [O Facebook e o LinkedIn guardam a pré-visualização antiga em cache] → Guia no `docs/operacao.md` para pedir nova leitura (Facebook Sharing Debugger, LinkedIn Post Inspector).
- [A IA escreve algo errado ou fora do tom] → Os textos são editáveis, as edições ficam protegidas e o painel mostra-os depois de gravar.
- [Custo da IA] → Só a equipa gera, com limite de 30 por hora, esforço baixo e cerca de 5 pedidos por notícia.
- [A cópia para a área de transferência falha (Safari, permissões)] → O aviso mostra o texto para copiar à mão.
- [A IA está em baixo ou a chave não existe] → Usa-se o texto de recurso, e a notícia grava-se sempre.
- [O Instagram no Android pode só aceitar uma imagem pelo menu de partilha, conforme a versão] → Há sempre o recurso de uma imagem, e o carrossel completo fica no .zip do painel.
- [Um vídeo do YouTube privado ou apagado não tem miniatura] → A Image CDN dá erro e usa-se a foto da banda por omissão.
- [O canvas fica bloqueado por uma imagem de outra origem] → Só se usam imagens servidas pela Image CDN na mesma origem. As imagens externas são substituídas pela foto por omissão.

## Plano de publicação

1. Criar a chave da API da Anthropic. A forma mais simples é a conta na Claude Console com `ant auth login`. Gravar `ANTHROPIC_API_KEY` no Netlify nos contextos `production`, `deploy-preview` e `branch-deploy`.
2. Aplicar a migração `0007` primeiro na base de teste e depois na de produção (`prod:db:migrate`). A coluna é opcional, por isso a versão anterior continua a funcionar.
3. Publicar na página de teste, testar a partilha num telemóvel Android e no PC, e validar a pré-visualização nos depuradores do Facebook e do LinkedIn.
4. Publicar em produção e correr o comando das notícias antigas com o `.env.production.local`.

Para voltar atrás: republicar a versão anterior no Netlify. A coluna nova é ignorada.

## Questões em aberto

- Hashtags extra por notícia (nome do álbum, sala do concerto): a IA propõe-nas a partir do texto e o administrador pode editá-las. Uma lista fixa por álbum pode vir depois, sem mudar este plano.
