# Tasks

Legenda: **[Tu]** precisa das tuas contas ou da tua decisão.

## 1. Salvar os dados e preparar o projeto

- [x] 1.1 **[Tu]** Descarregar do armazenamento do Replit a pasta `uploads` e os outros ficheiros para uma pasta fora do Git. Verificar: 31 ficheiros referidos no SQL estão presentes
- [x] 1.2 Criar um verificador que compara o SQL com a pasta e grava tipo, tamanho e SHA-256. Verificar: um ficheiro retirado de propósito causa erro com o seu nome
- [x] 1.3 Corrigir os 31 endereços do `package-lock.json`, retirar pacotes e ficheiros do Replit, criar `.env.example` e comandos que funcionem em Windows. Verificar: `npm ci`, `npm run check` e `npm run build` passam
- [x] 1.4 Instalar testes Vitest e Playwright e uma base Postgres de teste. Verificar: um teste de exemplo de cada tipo passa
- [x] 1.5 Rever alertas de `npm audit` de produção e remover dependências não usadas. Verificar: nenhum alerta crítico, e cada alerta alto restante tem justificação escrita
- [x] 1.6 Substituir `replit.md` por `README.md`, sem palavras-passe, e reforçar `.gitignore`. Verificar: a procura pela palavra-passe antiga só encontra código ainda a retirar em 3.1 e nenhum ficheiro privado está no Git

## 2. Netlify e base de dados

- [x] 2.1 **[Tu]** Criar o projeto Neon (Postgres 16, Europa), com ramos de produção e de teste, e o projeto Netlify `snowmanprogrock`; confirmar limites. Verificar: `netlify status` mostra o projeto certo e cada contexto tem o seu `DATABASE_URL`
  - Resultado (5 dez 2026): Neon square-art-26875909 (Postgres 18, Londres) com ramos production e teste; Netlify snowmanprogrock no plano grátis antigo; DATABASE_URL próprio em produção e nos contextos de teste. Postgres 18 em vez de 16: importação e testes passaram.
- [x] 2.2 Criar `netlify.toml`, função Express, redirecionamentos, cabeçalhos e JSON 404. Verificar: testes cobrem página direta, rota de API inexistente e corpo original do webhook
- [x] 2.3 Separar rotas por tema, passar para `bcryptjs` e retirar arranque por servidor fixo. Verificar: testes das rotas existentes passam e a falta de Stripe não afeta notícias
- [x] 2.4 Ligar `pg` à base por `DATABASE_URL` e criar migrações e comando que as aplica. Verificar: base vazia fica pronta e coincide com o esquema
- [x] 2.5 Criar migrações para ficheiros, portes, reservas, eventos Stripe e limites, com regras de integridade. Verificar: testes rejeitam stock negativo e valores duplicados
- [x] 2.6 Remover `MemStorage`, dados iniciais e reposição de dados. Verificar: arrancar duas vezes não altera nenhuma tabela
- [x] 2.7 Criar importação única e relatório de contagens. Verificar: contagens da spec, reversão em erro e recusa da segunda execução

## 3. Contas e segurança

- [x] 3.1 Retirar contas e rotas de configuração predefinidas e criar comando local de administração. Verificar: palavra-passe antiga recusada, conta nova entra e procura no código não encontra a antiga
- [x] 3.2 Ler conta e papel em cada pedido e proteger o último administrador. Verificar: testes de conta desativada, editor e último administrador
- [x] 3.3 Limitar campos das respostas e registos. Verificar: testes procuram palavras-passe e dados pessoais e não encontram
- [x] 3.4 Corrigir saída, cookies, origem, validação de registo e limite de tentativas. Verificar: testes 403 e 429 e reutilização do cookie antigo recusada
- [x] 3.5 Ajustar o painel às permissões e erros. Verificar: teste no browser como administrador e editor

## 4. Ficheiros

- [x] 4.1 Testar numa pré-visualização uma foto, um vídeo de 50 MB em Chrome e Safari e um download de 300 MB. Verificar: os três funcionam; caso contrário, parar e pedir decisão sobre R2
  - Resultado (4 dez 2026): Chrome e o motor do Safari (WebKit, Windows) passaram. Sem iPhone ou Mac para testar: o responsável aceitou este risco.
- [x] 4.2 Criar envio em partes com permissões, tipo real, limites, soma e limpeza de envios incompletos. Verificar: testes de limite, tipo proibido, interrupção e retoma
- [x] 4.3 Servir imagens e vídeos e bloquear ficheiros privados. Verificar: testes de `Range`, cabeçalhos, 404 e armazéns separados
- [x] 4.4 Adaptar `ObjectUploader` e as páginas que o usam. Verificar: enviar em galeria, notícias, membros, biografia, produtos e perfil
- [x] 4.5 Importar os ficheiros descarregados e marcar os pagos como privados. Verificar: 31 somas iguais, imagens e vídeos abrem e ficheiros pagos dão 404 ao público
- [x] 4.6 Criar componente de imagem adaptada com imagem própria de reserva. Verificar: nenhuma página usa Unsplash nem descarrega originais como miniatura
- [x] 4.7 Comprimir vídeos no envio (no browser, WebCodecs) e criar miniaturas a partir do vídeo. Verificar: vídeo real de 47,9 MB passa a 10,7 MB com o índice no início; teste de miniatura e de conversão no browser
- [x] 4.8 **[Tu]** Na publicação, usar a versão comprimida do vídeo do ensaio e a sua miniatura (preparadas em media-otimizado/). Verificar: o vídeo na galeria abre e avança sem travar
  - 5/12/2026: miniatura gerada no painel de produção; o vídeo abre e avança sem travar

## 5. Loja e downloads

- [x] 5.1 Criar cálculo único de preço, validação de carrinho e tabela de portes no painel. Verificar: testes de 1299 + 400 = 1699, quantidade inválida, linhas repetidas, país sem preço e só digital
- [x] 5.2 Criar checkout com sessão, dono, chave única e reserva de stock; apagar rotas inseguras. Verificar: testes de duplo clique, duas compras da última unidade e encomenda falsa
- [x] 5.3 Criar webhook único e tratamento de pagamentos pendentes, falhados, tardios e vencidos. Verificar: testes com assinatura, valor errado, repetição, Multibanco e devolução única de stock
- [x] 5.4 Proteger encomendas e histórico de produtos e limitar mudanças de estado válidas. Verificar: testes de outro cliente e produto já vendido
- [x] 5.5 Refazer carrinho, checkout e confirmação, com cinco idiomas e morada obrigatória para artigos físicos. Verificar: browser cobre sucesso, falha, pendente e nenhum `NaN`
- [x] 5.6 Criar autorizações de download e entrega em partes. Verificar: testes de 5 usos, pedidos simultâneos, retoma, prazo e soma de um ficheiro grande
- [x] 5.7 Bloquear produtos digitais sem ficheiro próprio e mostrar aviso no painel. Verificar: endereço `example.com` e partilha externa não são vendáveis
- [x] 5.8 Manter a compra fechada por `STORE_ENABLED=false` e reescrever `STRIPE_SETUP.md`. Verificar: catálogo abre, checkout é recusado e webhook responde

## 6. Contactos e comentários

- [x] 6.1 Validar contactos, uniformizar estados e corrigir o total do painel. Verificar: testes dos cinco tipos e contacto recebido incluído no total
- [x] 6.2 Mostrar só comentários aprovados do conteúdo pedido e separar a lista do painel. Verificar: teste não revela pendentes nem identificadores
- [x] 6.3 Aplicar limites e melhorar mensagens de erro nos formulários. Verificar: excesso dá 429 e o texto do visitante mantém-se

## 7. Visual e experiência

- [x] 7.1 Definir cores, letras, espaços e componentes comuns, com letras servidas pelo site. Verificar: página de amostra a 360, 768 e 1440 píxeis e contraste AA
- [x] 7.2 Refazer navegação, rodapé e página inicial. Verificar: teclado, menor movimento e versão sem concertos futuros
- [x] 7.3 Melhorar banda, notícias, concertos e galeria. Verificar: capturas nos três tamanhos e galeria por teclado e gesto
- [x] 7.4 Melhorar catálogo, produto e área de cliente. Verificar: capturas nos três tamanhos e percurso de compra por teclado
- [x] 7.5 Separar textos de idioma e completar cinco idiomas. Verificar: teste de chaves em falta e percurso completo em inglês
  - Nota: textos comuns, de pagamento, cookies e legais ficaram em ficheiros próprios (client/src/lib/*-text.ts). Os textos de cada página continuam na página, mas um teste garante os cinco idiomas e a ausência de português fixo.
- [x] 7.6 Uniformizar carregamento, erro, conteúdo vazio e 404. Verificar: testes com API lenta, com erro e sem dados
- [x] 7.7 Carregar páginas e painel só quando necessários. Verificar: a página inicial não descarrega código do painel

## 8. Pesquisa, privacidade e atualização

- [x] 8.1 Criar dados de partilha, estado 404, mapa do site e robots. Verificar: pedido sem JavaScript recebe título e imagem de uma notícia
- [x] 8.2 Criar consentimento e bloquear Analytics, YouTube e Spotify até aceitar. Verificar: teste de rede para recusar, aceitar e mudar a escolha
- [x] 8.3 Criar rascunhos de privacidade e condições de venda nos cinco idiomas. Verificar: ligações no rodapé e aviso claro de campos por preencher
- [x] 8.4 Juntar os dois ficheiros `sw.js` e corrigir atualização. Verificar: passar de uma versão antiga para nova sem ciclo e sem guardar API

## 9. Testar e publicar

- [x] 9.1 Publicar numa pré-visualização, importar dados e correr todos os testes. Verificar: relatório sem falhas e produção inalterada
  - Resultado (5 dez 2026): página de teste com os dados importados; 145 testes rápidos e 83 no browser a passar; produção continua vazia.
- [x] 9.2 Medir acessibilidade e velocidade. Verificar: axe sem erros graves e metas Lighthouse da spec cumpridas
  - Resultado (5 dez 2026): acessibilidade 100 nas três páginas; velocidade início 85 (mediana de 84, 88, 85), galeria 89, loja 87. Lighthouse 12 em telemóvel com --throttling.cpuSlowdownMultiplier=1, porque este PC tem benchmarkIndex 218. Repetir com o PageSpeed Insights depois de publicar.
- [x] 9.3 **[Tu]** Rever o site na pré-visualização e aprovar aspeto e conteúdo. Verificar: aprovação por escrito
- [x] 9.4 **[Tu]** Autorizar produção; fazer cópia, publicar, importar e criar administrador. Verificar: contagens, ficheiros e testes principais passam em `netlify.app`
  - Resultado (5 dez 2026): publicado em snowmanprogrock.netlify.app; base com 6 migrações e as contagens da spec; 31 ficheiros conferidos (29 públicos iguais, 2 pagos escondidos); administrador criado pelo responsável; loja fechada.
- [x] 9.5 Escrever guia de cópias, recuperação e publicação e testar uma recuperação. Verificar: contagens iguais numa base nova
  - Resultado (5 dez 2026): guia em docs/operacao.md; cópia da base de teste reposta num ramo Neon novo com as mesmas contagens nas 19 tabelas; cópia dos 32 ficheiros (136 MB) conferida.

## 10. Ligar o domínio e abrir a loja

- [x] 10.1 **[Tu]** Anotar todos os registos DNS e baixar o TTL. Verificar: cópia inclui A, CNAME, MX e TXT
  - Registos anotados antes da mudança; replit-verify removido
- [x] 10.2 **[Tu]** Juntar o domínio ao Netlify e mudar só `www` e o domínio sem `www`, pelos valores que o Netlify indicar. Verificar: HTTPS, redirecionamentos e MX/TXT inalterados
  - 5/12/2026: A 75.2.60.5, CNAME www → snowmanprogrock.netlify.app; certificado Let's Encrypt até 5/3/2027; www principal, http e domínio sem www com 301 para https://www; MX (5) e SPF iguais
- [x] 10.3 Testar site e email do domínio. Verificar: páginas, painel e receção de um email de teste
  - 5/12/2026: páginas, painel, API, ficheiros, sitemap e 404 verificados em https://www; reencaminhamento info@ criado na Namecheap e email de teste recebido
- [x] 10.4 **[Tu]** Preencher portes, enviar ficheiros digitais e aprovar textos legais. Verificar: cada produto vendável passa as validações do painel
  - 5/12/2026: portes PT, ES, FR, DE e UK definidos; textos legais aprovados pelo responsável; LEGAL_APPROVED=true. Chaves reais e webhook só em production; loja aberta com cópia da base feita antes
- [x] 10.5 **[Tu]** Configurar chaves e webhook Stripe e testar cartão, MB WAY e Multibanco em modo de teste. Verificar: encomenda, stock e download corretos
  - 5/12/2026: sandbox Stripe na página loja-teste (base teste): 4 encomendas pagas (29,96 €), nenhuma a rever; avisos succeeded e requires_action (MB WAY/Multibanco) recebidos; download gerado
- [ ] 10.6 **[Tu]** Autorizar a abertura da loja e uma compra real pequena com reembolso. Verificar: valor cobrado igual ao mostrado e reembolso visível no Stripe
  - 5/12/2026: loja aberta; a compra real com reembolso fica para o responsável fazer mais tarde
- [ ] 10.7 **[Tu]** Após 7 dias sem problemas, guardar cópia final e decidir cancelar o Replit. Verificar: cópia abre fora do Replit
  - 5/12/2026: nada existe só no Replit (base importada e reposição testada; os 31 ficheiros usados estão em media-replit e no Netlify; produtos digitais sem ficheiros no Replit). Falta copiar media-replit, backup_base_dados.sql e backups para fora do PC

## Workflow follow-up

- Rever e arquivar a mudança depois da aprovação final.
