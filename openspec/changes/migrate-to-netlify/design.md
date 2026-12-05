# Design

## Context

A razão da mudança está em `proposal.md`. O site tem três partes: páginas React, API Express e Postgres. Só uma parte depende mesmo do Replit: o armazenamento de ficheiros.

Limites que contam:

| Facto | Consequência |
|---|---|
| Uma função Netlify recebe até 6 MB (4,5 MB em ficheiros), envia até 20 MB e corre até 60 segundos | Ficheiros grandes têm de ir em partes |
| Já existe um vídeo de cerca de 50 MB | O vídeo não cabe numa só resposta |
| O SQL vem do Postgres 16 e o PC tem `psql` 12 | O `psql` 12 pode não aceitar os comandos `\restrict` |
| O email do domínio usa registos MX próprios | O DNS fica no fornecedor atual |
| A conta Netlify tem o plano grátis antigo, sem Netlify Database | A base fica na Neon |
| O plano é partilhado com outros 11 sites | É preciso ver o consumo antes de abrir |

Não foi possível testar `npm ci`, TypeScript e a build nesta fase. O `package-lock.json` aponta para um servidor interno do Replit. A tarefa 1.3 resolve isto.

## Goals / Non-Goals

**Goals:**
- Mudar a casa do site sem o reescrever de raiz.
- Poder testar tudo antes de mexer no domínio.

**Non-Goals:**
- Trocar React, Express ou Drizzle.
- Enviar emails automáticos.

## Decisions

### 1. Express numa função Netlify
O Express corre com `serverless-http` e o Vite gera as páginas. As rotas são divididas por tema.
- Alternativa: reescrever tudo em funções separadas. Dá mais trabalho e mais risco.
- `bcrypt` passa a `bcryptjs`, que lê as mesmas palavras-passe e não precisa de compilação. Sessões continuam no Postgres.
- O webhook Stripe recebe o corpo original, antes da leitura de JSON.

### 2. Base de dados na Neon
Escolha do dono do site. Usa Postgres 16, `pg` e a versão atual do Drizzle, com a ligação em `DATABASE_URL`.
- Alternativa: mudar a conta Netlify para créditos. Afetaria os outros 11 sites.
- Produção e pré-visualizações usam ramos diferentes da Neon, com um `DATABASE_URL` para cada contexto no Netlify. O código recusa pré-visualizações sem ramo próprio.
- As migrações ficam em `database/migrations` e correm com `npm run db:migrate`, numa transação e com registo. Em produção, só depois de uma cópia. Não há `db:push`.

### 3. Importação por programa próprio
Um programa lê só os blocos de dados das tabelas do site e grava tudo numa transação. Assim não depende da versão do `psql`.
- Ficam de fora `_system`, `seed_meta` e `user_sessions`. O utilizador é importado inativo e com palavra-passe inutilizada; o comando de administração define uma nova e ativa a conta.
- A importação corre primeiro localmente, depois numa pré-visualização e só depois em produção.

### 4. Ficheiros no Netlify Blobs, em partes
- **Enviar**: o browser envia partes de 4 MB. O servidor confirma tipo real, tamanho e soma de controlo, e só então publica o ficheiro.
- **Guardar**: uma tabela `media_files` tem tipo, tamanho, número de partes, dono, se é público ou privado e uso.
- **Ver vídeo**: o servidor responde a pedidos `Range` com no máximo uma parte.
- **Ver imagem**: o Netlify Image CDN lê `/objects/...` e cria o tamanho pedido.
- **Descarregar música**: o browser pede as partes com uma autorização, junta-as e verifica a soma.
- **Limpar**: uma tarefa agendada apaga envios incompletos com mais de 24 horas.

Produção e pré-visualizações usam armazéns diferentes.

A tarefa 4.1 testa isto antes do resto. Se Image CDN, vídeo em Safari ou download grande falhar, o trabalho para e o dono escolhe se quer usar Cloudflare R2. Este aceita ficheiros grandes diretamente, mas exige outra conta.

### 5. Regras da loja no servidor
Todos os preços ficam em cêntimos. O erro atual está em `server/routes.ts`: o total já está em cêntimos e é multiplicado por 100 outra vez.

| Problema | Solução |
|---|---|
| Encomendas e pagamentos soltos | Apagar `POST /api/orders`, `POST /api/orders/:id/items` e `POST /api/create-payment-intent` |
| Encomenda sem cliente, por isso o download nunca aparece | Guardar `userId` da sessão |
| Stock nunca desce | Baixar numa transação, só se houver unidades |
| Falha temporária cancela a encomenda | Manter pendente até o Stripe cancelar ou o prazo acabar |
| Avisos repetidos | Tabela `stripe_events` com identificador único |
| Duplo clique | Chave única por tentativa de checkout, usada também no Stripe |
| Confirmação mostra `NaN` | Usar `price` e `quantity`, que existem na base |

O prazo da reserva é 30 minutos, ou o prazo da referência Multibanco. Antes de devolver stock, o servidor cancela ou confirma o pagamento no Stripe. Um pagamento tardio nunca passa a "pago" sem stock: fica sinalizado para a equipa.

As tarefas agendadas tratam reservas vencidas. Como o Netlify só as corre no site publicado, também há um comando para testes.

A tabela `shipping_rates` começa vazia e é editada no painel. `STORE_ENABLED` começa em `false`.

### 6. Segurança
- O papel e o estado da conta são lidos na base em cada pedido.
- Tentativas e limites ficam no Postgres, porque a memória não é partilhada entre funções.
- As respostas usam listas de campos permitidos. Os registos não guardam o corpo das respostas.
- O servidor verifica `Origin` em alterações, menos no webhook, que usa assinatura.
- Os cabeçalhos incluem CSP, HSTS e `nosniff`.
- `/objects` nunca serve ficheiros privados.

### 7. Visual
Mantém-se a base de `design_guidelines.md`: preto, roxo, Poppins e Montserrat.
- A página inicial passa a ter imagem da banda, música em destaque, agenda com recurso aos concertos passados e produtos.
- A galeria usa mosaico e permite avançar por teclado ou gesto.
- A loja ganha carrinho lateral, quantidades e total com portes.
- As letras são servidas pelo próprio site. Páginas e painel são carregados só quando necessários.
- Os textos de idioma saem das páginas para ficheiros próprios, com teste que deteta chaves em falta.

### 8. Pesquisa e partilha
Uma Edge Function põe título, descrição, imagem e estado HTTP corretos na página inicial enviada. Se a base falhar, entrega os dados gerais do site.
- Alternativa: passar para Next.js. Resolve isto, mas obriga a reescrever o site.
- Quando o mesmo endereço serve dois idiomas, como `/banda`, o principal é o português.

### 9. Atualização no browser
Fica um só `client/public/sw.js`. Não guarda API, painel, cliente nem ficheiros. O ficheiro antigo na pasta certa guarda também respostas da API, o que pode mostrar dados velhos.

## Risks / Trade-offs

- [O Replit pode apagar as fotos] → Descarregar e verificar antes de qualquer outra tarefa. Só cancelar a subscrição depois de o site estar no ar.
- [Os ficheiros não abrem no Netlify Blobs como esperado] → Testar cedo; alternativa na decisão 4.
- [Os limites grátis do Netlify ou da Neon acabam] → Confirmar os limites, ver o consumo e criar alertas.
- [A Neon adormece sem visitas e a primeira resposta demora] → Medir na pré-visualização e mostrar o estado de carregamento.
- [A palavra-passe antiga está no histórico do Git] → Trocá-la e nunca a reutilizar. Limpar o histórico só com autorização.
- [Um pagamento real falha] → Testar primeiro com Stripe de teste; abrir a loja por último.
- [Textos legais errados] → São rascunhos até aprovação do responsável.

## Migration Plan

1. Copiar e verificar os ficheiros do Replit.
2. Preparar e testar o código localmente.
3. Importar para uma pré-visualização e testar.
4. Publicar em produção no endereço `netlify.app`, com a loja fechada.
5. Anotar o DNS atual, baixar o TTL e ligar o domínio.
6. Testar site, HTTPS e email.
7. Fazer a validação dos pagamentos e abrir a loja.
8. Cancelar o Replit só depois de 7 dias sem problemas e de uma cópia guardada fora dele.

**Voltar atrás**: publicar a versão anterior no Netlify. Antes de cada migração em produção, fazer uma cópia da base. Se o domínio falhar, repor os registos anotados; como o site no Replit já está em baixo, isso só repõe o estado atual.

## Open Questions

- Que preços de portes usar? Podem ser preenchidos no painel antes de abrir a loja.
- Que dados legais da banda ou empresa devem constar? Só são precisos antes de abrir a loja.
