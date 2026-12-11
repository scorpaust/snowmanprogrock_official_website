# Guia de operação do site

Como publicar, fazer cópias de segurança e recuperar o site da Snowman.

## Onde está cada coisa

| O quê | Onde |
|---|---|
| Site e API | Netlify, projeto `snowmanprogrock` |
| Base de dados | Neon, projeto `square-art-26875909`: ramo `production` (site verdadeiro) e `teste` (o `teste` expira a 11/12/2026; prolonga-o ou recria-o na Neon) |
| Fotos, vídeos e músicas | Netlify Blobs: armazém `media` (site verdadeiro) e `media-preview` (testes) |
| Pagamentos | Stripe: conta normal no site verdadeiro, sandbox nas páginas de teste |
| Domínio | Namecheap (DNS em `registrar-servers.com`) |
| Email | Reencaminhamento da Namecheap: `info@snowmanprogrock.com` vai para o Gmail da banda |

## Domínio

- O endereço principal é `https://www.snowmanprogrock.com`.
- `snowmanprogrock.com` e os endereços `http://` redirecionam para ele.
- `snowmanprogrock.netlify.app` também abre o site, mas os motores de busca só indexam o `www`.
- Registos DNS na Namecheap:
  - `A` em `@` → `75.2.60.5`
  - `CNAME` em `www` → `snowmanprogrock.netlify.app`
- Os registos `MX` e `TXT` (SPF) servem o email. Não os mudes.
- O certificado HTTPS é da Let's Encrypt, e o Netlify renova-o sozinho.
- Para criar outro endereço de email, vai à Namecheap: **Domain List → Manage → Redirect Email**. Em **Alias** escreve só a parte antes do `@`.

## Configurações no Netlify

Cada configuração tem um valor para o site verdadeiro (`production`) e outro para as páginas de teste (`deploy-preview` e `branch-deploy`).

| Nome | Site verdadeiro | Páginas de teste |
|---|---|---|
| `DATABASE_URL` | ramo `production` | ramo `teste` |
| `SESSION_SECRET` | próprio | próprio |
| `APP_ENV` | `production` | não existe |
| `MEDIA_STORE` | `media` | não existe (usa `media-preview`) |
| `SITE_URL` | `https://www.snowmanprogrock.com` | não existe |
| Chaves do Stripe | reais (`sk_live_`, `pk_live_`) | de sandbox (`sk_test_`, `pk_test_`) |
| `STORE_ENABLED`, `LEGAL_APPROVED` | `true` desde 5/12/2026 | `true` |
| `ANTHROPIC_API_KEY` | chave da API da Anthropic (textos de partilha) | a mesma chave |

Uma configuração alterada só entra em vigor na publicação seguinte.

## Comandos de produção

Os comandos que começam por `prod:` usam só o ficheiro `.env.production.local` (fora do Git), com a base `production` e o segredo do site verdadeiro. Os outros usam `.env.local`, que aponta para a base de teste.

| Comando | O que faz |
|---|---|
| `npm run prod:db:migrate` | Prepara ou atualiza a estrutura da base de produção |
| `npm run prod:db:backup` | Cópia da base de produção |
| `npm run prod:admin:set -- admin snowmanprogrock@gmail.com` | Palavra-passe do administrador de produção |
| `npm run prod:media:backup -- https://www.snowmanprogrock.com` | Cópia dos ficheiros de produção |
| `npm run prod:share:generate` | Gera os textos de partilha das notícias que ainda não os têm |
| `npm run prod:db:import -- backup_base_dados.sql` | Só na primeira vez: dados do Replit numa base vazia |
| `npm run prod:media:import -- backups/media-manifest-producao.json media-replit https://www.snowmanprogrock.com` | Só na primeira vez: ficheiros do Replit |

## Publicar uma versão nova

1. Corre os testes: `npm run check`, `npm test`, `npm run build` e `npm run test:e2e`.
2. Faz uma cópia da base: `npm run prod:db:backup`.
3. Se houver migrações novas em `database/migrations`, aplica-as:
   - primeiro na base de teste, com `npm run db:migrate`;
   - depois na de produção, com `npm run prod:db:migrate`.
4. Publica primeiro numa página de teste: `netlify deploy --build --context deploy-preview --alias teste`. Fica em `https://teste--snowmanprogrock.netlify.app`, com a base de teste e o Stripe em sandbox. Sem `--context deploy-preview`, a página fica sem base de dados.
5. Confere a página de teste. Depois publica: `netlify deploy --build --prod`.

Para voltar atrás, abre o Netlify, escolhe uma publicação anterior em **Deploys** e carrega em **Publish deploy**.

## Cópias de segurança

A Neon grátis só deixa voltar 6 horas atrás. Faz cópias tuas, pelo menos uma vez por semana e antes de cada publicação.

### Base de dados

```
npm run prod:db:backup
```

Fica um ficheiro em `backups/db-<data>.json.gz`. Guarda-o fora do computador, num disco externo ou noutro sítio privado: tem dados de clientes. `npm run db:backup` faz o mesmo para a base de teste.

### Fotos, vídeos e músicas

```
npm run prod:media:backup -- https://www.snowmanprogrock.com
```

Os ficheiros ficam em `backups/media/`. Da segunda vez, só descarrega o que mudou.

A pasta `backups/` nunca vai para o Git.

## Recuperar

### Um erro recente (menos de 6 horas)

Na Neon, em **Branches**, escolhe `production` e depois **Restore** para o momento antes do erro. A Neon guarda o estado atual num ramo à parte, por isso nada se perde.

### Um erro mais antigo, ou a base perdida

1. Na Neon, cria um ramo novo e vazio.
2. Aponta o `DATABASE_URL` do `.env.local` para esse ramo.
3. Corre `npm run db:migrate` e depois `npm run db:restore -- backups/db-<data>.json.gz`.
4. O comando confere as contagens de cada tabela e recusa uma base que já tenha dados.
5. Muda o `DATABASE_URL` de produção no Netlify para o ramo novo e publica outra vez.

Testado em 5 de dezembro de 2026: cópia da base de teste reposta num ramo novo, com as mesmas contagens nas 19 tabelas.

### Ficheiros perdidos

Os ficheiros de `backups/media/` voltam ao site com o mesmo endereço através do comando de importação (`npm run media:import`), desde que ainda sejam usados no conteúdo.

## Contas

| Tarefa | Comando |
|---|---|
| Criar ou reativar um administrador | `npm run admin:set -- <utilizador> <email>` (teste) ou `npm run prod:admin:set -- <utilizador> <email>` |
| Devolver stock de compras por pagar (corre sozinho de 15 em 15 minutos) | `npm run orders:release` |

As palavras-passe nunca ficam no código nem em ficheiros.

## Pagamentos

Ver [STRIPE_SETUP.md](../STRIPE_SETUP.md).

## Partilha das notícias nas redes sociais

Cada notícia tem botões para Facebook, X, LinkedIn e Instagram, e um **kit de partilha** no painel. Para o abrir, vai a **Notícias** e carrega no ícone de partilha da notícia.

### Textos

- Ao gravar uma notícia nova, ou ao mudar um título ou um conteúdo, o painel pede à IA (Claude) os textos para as 4 redes, nos 5 idiomas. Faz um idioma de cada vez e mostra o progresso. Se só mudarem as imagens, não gera nada.
- No kit podes:
  - mudar cada texto, as hashtags e a pré-visualização do link (título e resumo);
  - copiar o texto de cada rede;
  - carregar em **Gerar de novo** num idioma.
- O contador fica vermelho quando o texto passa o limite da rede, e o painel não grava até caber. Os limites são: X 280 (contando os links), Facebook e LinkedIn 1300, Instagram 2200 e 15 hashtags.
- Os textos que editas à mão ficam marcados como **Editado à mão** e mantêm-se quando os textos são gerados de novo.
- Se a IA falhar, ou se a chave `ANTHROPIC_API_KEY` não estiver no Netlify, ficam textos simples, feitos a partir do título e do início da notícia. O painel avisa quando isso acontece.
- Cada administrador pode gerar até 30 textos por hora.
- Para preencher de uma vez as notícias antigas: `npm run prod:share:generate`. Só gera os idiomas que ainda não têm textos da IA, e nunca mexe nos editados à mão.

### Imagens

- **Imagem de partilha:** no formulário da notícia, carrega no ícone de partilha de uma foto para a escolher. Sem escolha usa-se a primeira foto. Se a notícia só tiver vídeo, usa-se a miniatura do YouTube com o símbolo ▶. Sem fotos nem vídeo, usa-se a foto da banda.
- O kit descarrega a imagem com o título e o logótipo em três formatos:
  - 1200×630 para links;
  - 1080×1350 para o feed do Instagram;
  - 1080×1920 para as histórias.
- **Descarregar carrossel (.zip):** até 10 fotos da notícia em 1080×1350, a começar pela imagem de partilha. Publica-as juntas no Instagram.

### Vídeos

- Numa notícia com vídeo do YouTube, o site e o kit têm **Partilhar o vídeo**. O Facebook, o X e o LinkedIn mostram o vídeo a tocar, e o link da notícia vai no texto.
- No Instagram, publica o vídeo como **Reel** a partir do ficheiro original. O site não descarrega vídeos do YouTube. O texto do Instagram já convida a ver o vídeo pelo link da bio.

## Pré-visualização nas redes sociais

Quando alguém partilha uma notícia, o Facebook, o LinkedIn e o X mostram um título, um resumo e uma imagem. Os três vêm dos textos de partilha da notícia e da imagem de partilha.

O Facebook e o LinkedIn guardam essa pré-visualização durante vários dias. Se mudares o título, os textos ou a imagem de uma notícia já partilhada, pede-lhes que a leiam de novo:

- **Facebook:** abre https://developers.facebook.com/tools/debug/, cola o endereço da notícia (por exemplo `https://www.snowmanprogrock.com/noticias/<id>`) e carrega em **Debug**. Depois carrega em **Scrape Again**. Repete para cada idioma que uses, com `?lang=en`, `?lang=es` e assim por diante no fim do endereço.
- **LinkedIn:** abre https://www.linkedin.com/post-inspector/, cola o endereço e carrega em **Inspect**. A leitura nova fica guardada para as partilhas seguintes.

O X lê a página de novo sozinho, ao fim de alguns dias.

Nos dois depuradores, confirma que o título, o resumo e a imagem 1200×630 são os da notícia.

## Dados antigos do Replit

O Replit já não é usado. Tudo o que lá estava foi trazido para cá:
- a base, a partir de `backup_base_dados.sql`;
- os 31 ficheiros usados, a partir de `media-replit/`.

Guarda estes dois e a pasta `backups/` num disco externo ou na cloud.
