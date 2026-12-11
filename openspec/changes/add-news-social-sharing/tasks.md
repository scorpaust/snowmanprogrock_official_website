# Tarefas

Legenda: **[Tu]** precisa das tuas contas ou de uma decisão tua.

## 1. Dados e regras dos textos

- [x] 1.1 Criar a migração `0007_news_share` (`news.share_copy jsonb`, `news.share_copy_updated_at`, `news.share_image text`), atualizar `shared/schema.ts` e acrescentar `share_copy` à lista da cópia de segurança. Verificar: `npm run db:migrate` numa base vazia passa, e o teste de cópia e reposição continua a dar as mesmas contagens
- [x] 1.2 Criar em `shared/` o `shareCopySchema` (zod 3), o `fitShareCopy` (limites: X 280 contando o endereço como 23; Instagram 2200 e 15 hashtags; Facebook e LinkedIn 1300) e o `fallbackShareCopy` (título, início da notícia e hashtags da banda). Verificar: testes unitários cobrem cada limite, texto com emojis, notícia sem tradução e hashtags repetidas
- [x] 1.3 Criar `shareImageFor(news)` em `shared/` (imagem escolhida, primeira foto, miniatura `hqdefault` do YouTube, foto por omissão) e validar ao gravar que `share_image` é uma das fotos da notícia. Verificar: testes unitários cobrem os 4 casos, a foto escolhida apagada e um link do YouTube inválido
- [x] 1.4 Expor `shareCopy` em `GET /api/news` e `GET /api/news/:id`, com recurso quando falta. Verificar: teste da API mostra os textos guardados, ou os de recurso numa notícia antiga

## 2. Geração com IA

- [x] 2.1 Instalar `@anthropic-ai/sdk` e criar `server/share-ai.ts`: `claude-opus-5-5`, esforço `low`, `hasVideo` no pedido (texto do Instagram com o link da bio), saída estruturada com JSON Schema validado com zod 3, `fallbacks: "default"`, `timeout` de 45 s e prompt do sistema fixo. Confirmar se `zodOutputFormat` funciona com o zod 3. Verificar: testes com o cliente simulado cobrem uma resposta válida, JSON inválido, recusa, tempo esgotado e chave em falta (devolve os textos de recurso)
  - zodOutputFormat exige zod 4 (zod/v4): usado jsonSchemaOutputFormat com JSON Schema à mão e validação zod 3
- [x] 2.2 Criar `POST /api/admin/news/:id/share-copy/:lang` (geração de um idioma, mantendo os textos `edited`) e `PUT /api/admin/news/:id/share-copy` (edição validada pelo `fitShareCopy`), com sessão do painel, origem verificada e limite de 30 por hora (`takeHit`). Verificar: testes cobrem 401 sem sessão, 429 depois de 30 pedidos, edição acima do limite recusada e edições manuais preservadas numa nova geração
- [x] 2.3 Guardar a impressão digital do título e do conteúdo em `share_copy.source`, e gerar só quando mudam. Verificar: teste em que mudar só as imagens não pede nada à IA
- [x] 2.4 Criar o comando `npm run share:generate` (e `prod:share:generate`) para as notícias sem textos, um idioma de cada vez, com resumo no fim. Verificar: em PGlite com o cliente simulado, as notícias antigas ficam preenchidas e as que já tinham textos não mudam
  - Verificado com PGlite e IA simulada. Corrida real adiada: o ramo Neon teste expirou a 11/12/2026
- [x] 2.5 **[Tu]** Criar a chave da API da Anthropic (`ant auth login` ou chave na Claude Console) e gravá-la no Netlify (`production`, `deploy-preview` e `branch-deploy`), sem a mostrar. Verificar: a página de teste gera os textos de uma notícia real
  - Chave gravada no Netlify (production, deploy-preview, branch-deploy) e lida localmente de .env.anthropic.local

## 3. Partilha no site público

- [x] 3.1 Criar `client/src/lib/share-links.ts` (ligações do X, Facebook e LinkedIn com `?lang=` e `utm_*`). Verificar: testes unitários confirmam o formato de cada ligação e a codificação de acentos e emojis
- [x] 3.2 Acrescentar ao `netlify.toml` `remote_images` para `i.ytimg.com` e criar `client/src/lib/share-image.ts`, que desenha num canvas a imagem de partilha (Image CDN, mesma origem), o gradiente, o título, o logótipo e o ▶ nas miniaturas de vídeo, em 1200×630, 1080×1350 e 1080×1920, e o carrossel (até 10 imagens 1080×1350). Verificar: teste Playwright confirma o tamanho em píxeis de cada formato e o número de imagens do carrossel numa notícia com 12 fotos
  - Tamanhos 1200x630, 1080x1350 e 1080x1920 e carrossel de 10 verificados em tests/e2e/share-admin.spec.ts e share.spec.ts
- [x] 3.3 Criar o componente `ShareBar` com os botões (X; Facebook e LinkedIn com o texto copiado e uma janela com as instruções para colar; Instagram com o carrossel por `navigator.share({ files })`, uma só imagem se o aparelho recusar, ou descarga e cópia; copiar endereço; menu do telemóvel; "Partilhar o vídeo" só quando há vídeo do YouTube) e pô-lo em `NewsDetail` e nos cartões de `News`. Verificar: testes Playwright cobrem as ligações abertas, a partilha do vídeo (com e sem vídeo), o texto copiado, a cópia bloqueada, nenhum pedido às redes antes do clique, e o axe sem erros
- [x] 3.4 Traduzir botões, avisos e nomes acessíveis nos 5 idiomas. Verificar: o teste de idiomas encontra todas as chaves nos 5 idiomas

## 4. Pré-visualização nas redes

- [x] 4.1 Mudar `resolveMeta` e a edge function `meta.ts`: idioma a partir de `?lang=`, título e descrição a partir de `share_copy[lang].meta`, imagem pela `shareImageFor` com `w=1200&h=630&fit=cover`, e endereço principal sem parâmetros. Verificar: testes de `resolveMeta` cobrem `/noticias/:id?lang=es`, uma notícia sem textos, um `lang` inválido, a foto escolhida e uma notícia só com vídeo
- [x] 4.2 Acrescentar ao `docs/operacao.md` como renovar a pré-visualização no Facebook Sharing Debugger e no LinkedIn Post Inspector. Verificar: o guia tem os dois endereços e os passos

## 5. Kit de partilha no painel

- [x] 5.1 Em `NewsManagement`, depois de gravar com título ou conteúdo alterados, gerar os 5 idiomas (2 de cada vez) com progresso, e avisar quando foram usados os textos de recurso. Verificar: teste Playwright com a API simulada mostra o progresso e o aviso
- [x] 5.2 Criar a secção "Kit de partilha": separadores por idioma, texto editável por rede com contador (vermelho acima do limite, sem gravar), botões de copiar e de gerar de novo, e descarga das 3 imagens. Verificar: testes Playwright cobrem a edição gravada, o bloqueio acima do limite, a cópia e a descarga
- [x] 5.3 No formulário da notícia, permitir marcar uma foto como imagem de partilha. No kit: "Descarregar carrossel" (.zip com `fflate`, até 10 imagens numeradas), "Partilhar o vídeo" quando há vídeo, e no separador Instagram o aviso sobre publicar o vídeo como Reel. Verificar: testes Playwright cobrem a foto escolhida refletida na pré-visualização do kit, o .zip com 10 ficheiros numa notícia com 12 fotos, e o aviso visível só com vídeo
- [x] 5.4 Documentar o kit, a imagem de partilha, o carrossel, os Reels e o comando `share:generate` no `README.md` e no `docs/operacao.md`. Verificar: os comandos documentados correm como estão escritos
  - share:generate corrido na base de teste com IA: 3 notícias, 15 idiomas gerados, 0 de recurso (2,5 min)
  - Comandos documentados; a corrida real de share:generate espera pelo novo ramo Neon de teste

## 6. Verificação final

- [x] 6.1 Correr `npm run check`, `npm test`, `npm run build` e `npm run test:e2e`, e publicar na página de teste com `--context deploy-preview`. Verificar: tudo passa, e uma notícia de teste mostra os textos gerados
  - 195 unitários e 98 no browser a passar; publicado em teste--snowmanprogrock.netlify.app: textos gerados na API, og:title em es com ?lang=es, miniatura do YouTube pela Image CDN com 200
- [x] 6.2 **[Tu]** Partilhar uma notícia de teste a partir de um telemóvel Android e do PC no X, Facebook, LinkedIn e Instagram, e ver a pré-visualização nos depuradores do Facebook e do LinkedIn. Verificar: o texto, a imagem e o idioma estão certos em cada rede
  - Aprovado pelo responsável a 11/12/2026, com a janela de colar no Facebook e no LinkedIn
- [x] 6.3 Aplicar a migração em produção (`prod:db:migrate`), publicar (`netlify deploy --build --prod`) e correr `prod:share:generate`. Verificar: as notícias públicas têm botões e textos, e a pré-visualização de uma notícia antiga usa o texto novo
  - 11/12/2026: cópia da base feita, 0007 aplicada em produção, publicado, prod:share:generate gerou 15 idiomas (3 notícias) sem recurso; og:title em pt e es e imagem 1200x630 com 200

## Seguimento

- Arquivar a mudança depois da aprovação final.
