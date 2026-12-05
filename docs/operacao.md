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

Uma configuração alterada só entra em vigor na publicação seguinte.

## Comandos de produção

Os comandos que começam por `prod:` usam só o ficheiro `.env.production.local` (fora do Git), com a base `production` e o segredo do site verdadeiro. Os outros usam `.env.local`, que aponta para a base de teste.

| Comando | O que faz |
|---|---|
| `npm run prod:db:migrate` | Prepara ou atualiza a estrutura da base de produção |
| `npm run prod:db:backup` | Cópia da base de produção |
| `npm run prod:admin:set -- admin snowmanprogrock@gmail.com` | Palavra-passe do administrador de produção |
| `npm run prod:media:backup -- https://www.snowmanprogrock.com` | Cópia dos ficheiros de produção |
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

## Dados antigos do Replit

O Replit já não é usado. Tudo o que lá estava foi trazido para cá:
- a base, a partir de `backup_base_dados.sql`;
- os 31 ficheiros usados, a partir de `media-replit/`.

Guarda estes dois e a pasta `backups/` num disco externo ou na cloud.
