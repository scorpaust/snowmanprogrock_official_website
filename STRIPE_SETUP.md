# Configurar os pagamentos

A loja abriu no site verdadeiro a 5 de dezembro de 2026. O catálogo fica sempre visível. A compra só funciona quando tudo o que está abaixo estiver certo.

## Variáveis

| Nome | Para que serve |
|---|---|
| `STRIPE_SECRET_KEY` | Chave secreta do Stripe. Nunca vai para o Git |
| `STRIPE_PUBLIC_KEY` | Chave pública (`pk_...`), do mesmo modo que a secreta. O servidor entrega-a à página de pagamento |
| `STRIPE_WEBHOOK_SECRET` | Confirma que os avisos vêm mesmo do Stripe |
| `STORE_ENABLED` | `true` abre a compra. Qualquer outro valor fecha-a |
| `LEGAL_APPROVED` | `true` só depois de aprovares a privacidade e as condições de venda |
| `APP_ENV` | `production` só no site verdadeiro. Sem isto, chaves reais são recusadas |

- Nas páginas de teste usa só chaves do sandbox do Stripe (`sk_test_...` ou `rk..._test_...`, e `pk_test_...`).
- Se as chaves pública e secreta forem de modos diferentes, a loja fica fechada.

Para fechar a loja depressa, põe `STORE_ENABLED=false` no contexto `production` do Netlify e publica outra vez.

## Gravar as chaves no Netlify

As chaves nunca passam pelo chat nem pelo Git.

1. Preenche um destes ficheiros, que ficam fora do Git:
   - `.env.stripe-teste.local`, com as chaves do sandbox e o segredo do webhook de teste;
   - `.env.stripe-producao.local`, com as chaves reais e o segredo do webhook do site verdadeiro.
2. Corre `npm run stripe:env -- teste` ou `npm run stripe:env -- producao`. O comando confere o formato e grava sem mostrar os valores. Em `teste` também abre a loja nas páginas de teste. Em `producao` não mexe em `STORE_ENABLED` nem em `LEGAL_APPROVED`.
3. Publica outra vez para as chaves entrarem em vigor.

Depois de gravadas, podes apagar o ficheiro de produção ou guardá-lo num sítio seguro.

## Passos no Stripe

Faz estes passos duas vezes: no sandbox (clica no nome da conta e escolhe **Switch to sandbox**) e na conta normal.

1. Ativa Cartão, MB WAY e Multibanco em **Settings > Payment methods**.
2. Em **Developers > Webhooks**, cria um destino:
   - sandbox: `https://loja-teste--snowmanprogrock.netlify.app/api/stripe-webhook`, ou o endereço da página de teste que usares;
   - conta normal: `https://www.snowmanprogrock.com/api/stripe-webhook`.
3. Escolhe estes avisos:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `payment_intent.processing`
   - `payment_intent.requires_action`
   - `payment_intent.canceled`
4. Copia o segredo do webhook (`whsec_...`) para o ficheiro certo e corre `npm run stripe:env`.
5. No painel do site, em **Encomendas**, define os portes por país.
6. Faz compras de teste na página de teste, com cartão, MB WAY e Multibanco:
   - `4242 4242 4242 4242`: pagamento aceite;
   - `4000 0000 0000 9995`: cartão recusado;
   - `4000 0027 6000 3184`: pede confirmação do banco.
7. Só depois põe `STORE_ENABLED=true` no site verdadeiro, e faz uma compra real pequena com reembolso.

## Como funciona

- O servidor calcula o total em cêntimos. Os preços enviados pelo browser não contam.
- O stock fica reservado 30 minutos, ou até ao prazo da referência Multibanco.
- De 15 em 15 minutos, o site cancela no Stripe as compras vencidas e devolve o stock. Para o fazer à mão: `npm run orders:release`.
- Só um aviso assinado do Stripe, ou uma consulta direta ao Stripe, marca uma encomenda como paga. A equipa não o pode fazer à mão.
- Uma encomenda "A rever" teve um pagamento com valor errado ou sem stock. Vê-a no Stripe antes de a enviar.
- Cancelar uma encomenda paga no painel **não devolve o dinheiro nem o stock**. Faz o reembolso no Stripe e acerta o stock no produto.
