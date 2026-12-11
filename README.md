# Site da banda Snowman

Site com páginas em React, API em Express e base de dados Postgres.

- Endereço: https://www.snowmanprogrock.com (o endereço sem `www` redireciona para este)
- Alojamento: Netlify, projeto `snowmanprogrock`
- Base de dados: Neon (Postgres)
- Pagamentos: Stripe

O site saiu do Replit em dezembro de 2026. O plano dessa mudança está em `openspec/changes/migrate-to-netlify/`.

## Começar

1. Instala o Node.js 22 e o Netlify CLI (`npm i -g netlify-cli`).
2. Corre `npm ci`.
3. Copia `.env.example` para `.env.local` e preenche os valores. Usa sempre a base de teste no `.env.local`.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run check` | Verifica os tipos |
| `npm test` | Corre os testes rápidos |
| `npm run test:e2e` | Testa no browser (corre `npm run build` antes) |
| `npm run build` | Prepara o site |
| `npm run db:migrate` | Prepara ou atualiza a estrutura da base de teste |
| `npm run admin:set -- <utilizador> <email>` | Cria ou reativa um administrador na base de teste |
| `npm run db:backup` / `npm run db:restore -- <ficheiro>` | Cópia da base de dados e recuperação |
| `npm run media:backup -- <site>` | Cópia de todos os ficheiros de um site |
| `npm run stripe:env -- teste` ou `producao` | Grava as chaves do Stripe no Netlify sem as mostrar |
| `npm run share:generate` | Gera os textos de partilha das notícias que ainda não os têm (base de teste) |

Os comandos que começam por `prod:` atuam no site verdadeiro. Estão explicados em [docs/operacao.md](docs/operacao.md).

## Documentação

- [docs/operacao.md](docs/operacao.md): publicar, cópias de segurança, recuperação, domínio, email e partilha nas redes sociais
- [STRIPE_SETUP.md](STRIPE_SETUP.md): pagamentos e loja
- [docs/alertas-de-seguranca.md](docs/alertas-de-seguranca.md): alertas de segurança aceites

## Dados privados

Nunca vão para o Git:
- os ficheiros `.env*`, exceto o `.env.example`;
- a cópia SQL do Replit (`backup_base_dados.sql`);
- as pastas `media-replit/`, `media-otimizado/` e `backups/`.
