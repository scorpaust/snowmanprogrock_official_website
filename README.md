# Site da banda Snowman

Site com páginas em React, API em Express e base de dados Postgres. Está a ser mudado para o Netlify. O plano está em `openspec/changes/migrate-to-netlify/`.

## Começar

1. Instala o Node.js 22.
2. Corre `npm ci`.
3. Copia `.env.example` para `.env` e preenche os valores.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run check` | Verifica os tipos |
| `npm test` | Corre os testes rápidos |
| `npm run test:e2e` | Testa no browser (corre `npm run build` antes) |
| `npm run build` | Prepara o site |
| `npm run media:verify -- <ficheiro.sql> <pasta>` | Confirma que os ficheiros descarregados estão todos |
| `npm run db:migrate` | Prepara ou atualiza a estrutura da base |
| `npm run db:import -- <ficheiro.sql>` | Põe os dados antigos numa base nova e vazia |
| `npm run admin:set -- <utilizador> <email>` | Cria ou reativa um administrador |
| `npm run db:backup` / `npm run db:restore -- <ficheiro>` | Cópia da base de dados e recuperação |
| `npm run media:backup -- <site>` | Cópia de todos os ficheiros do site |

## Publicar, cópias e recuperação

Ver [docs/operacao.md](docs/operacao.md).

## Dados privados

O ficheiro SQL, os ficheiros descarregados e o `.env` nunca vão para o Git.
