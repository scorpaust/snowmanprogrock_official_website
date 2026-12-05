# Guia de operação do site

Como publicar, fazer cópias de segurança e recuperar o site da Snowman.

## Onde está cada coisa

| O quê | Onde |
|---|---|
| Site e API | Netlify, projeto `snowmanprogrock` |
| Base de dados | Neon, projeto `square-art-26875909`: ramo `production` (site verdadeiro) e `teste` |
| Fotos, vídeos e músicas | Netlify Blobs: armazém `media` (site verdadeiro) e `media-preview` (testes) |
| Pagamentos | Stripe |
| Domínio e email | Registo atual do domínio (DNS em `registrar-servers.com`) |

O ficheiro `.env.local` diz a que base se ligam os comandos. Confirma sempre a linha `NEON_BRANCH=` antes de correr um comando que escreve na base.

## Comandos de produção

Os comandos que começam por `prod:` usam só o ficheiro `.env.production.local` (fora do Git), com a base `production` e o segredo do site verdadeiro. Os outros usam `.env.local`, que aponta para a base de teste.

| Comando | O que faz |
|---|---|
| `npm run prod:db:migrate` | Prepara ou atualiza a estrutura da base de produção |
| `npm run prod:db:import -- backup_base_dados.sql` | Primeira importação dos dados do Replit (só numa base vazia) |
| `npm run prod:db:backup` | Cópia da base de produção |
| `npm run prod:admin:set -- admin snowmanprogrock@gmail.com` | Palavra-passe do administrador de produção |
| `npm run prod:media:import -- backups/media-manifest-producao.json media-replit https://snowmanprogrock.netlify.app` | Primeira importação dos ficheiros, com o vídeo comprimido |
| `npm run prod:media:backup -- https://www.snowmanprogrock.com` | Cópia dos ficheiros de produção |

## Publicar uma versão nova

1. Corre os testes: `npm run check`, `npm test`, `npm run build` e `npm run test:e2e`.
2. Faz uma cópia da base (secção seguinte).
3. Se houver migrações novas em `database/migrations`, aplica-as à base de produção com `npm run db:migrate`.
4. Publica primeiro numa página de teste: `netlify deploy --build --context deploy-preview --alias teste` (usa a base de teste e as chaves de teste do Stripe).
5. Confere a página de teste. Depois publica: `netlify deploy --build --prod`.

Para voltar atrás, abre o Netlify, escolhe uma publicação anterior em **Deploys** e carrega em **Publish deploy**.

## Cópias de segurança

A Neon grátis só deixa voltar 6 horas atrás. Faz cópias tuas, pelo menos uma vez por semana e antes de cada publicação.

### Base de dados

Com o `.env.local` a apontar para a base certa:

```
npm run db:backup
```

Fica um ficheiro em `backups/db-<data>.json.gz`. Guarda-o fora do computador, num disco externo ou noutro sítio privado: tem dados de clientes.

### Fotos, vídeos e músicas

Precisa do `SESSION_SECRET` desse site no `.env.local`:

```
npm run media:backup -- https://www.snowmanprogrock.com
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
| Criar ou reativar um administrador | `npm run admin:set -- <utilizador> <email>` |
| Devolver stock de compras por pagar (corre sozinho de 15 em 15 minutos) | `npm run orders:release` |

As palavras-passe nunca ficam no código nem em ficheiros.

## Pagamentos

Ver [STRIPE_SETUP.md](../STRIPE_SETUP.md).
