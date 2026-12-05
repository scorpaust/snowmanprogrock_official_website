# Configurar os pagamentos

A loja fica fechada até tudo isto estar feito. O catálogo continua visível.

## Variáveis

| Nome | Para que serve |
|---|---|
| `STRIPE_SECRET_KEY` | Chave secreta do Stripe. Nunca vai para o Git |
| `STRIPE_PUBLIC_KEY` | Chave pública (`pk_...`), do mesmo modo que a secreta. O servidor entrega-a à página de pagamento |
| `STRIPE_WEBHOOK_SECRET` | Confirma que os avisos vêm mesmo do Stripe |
| `STORE_ENABLED` | `true` abre a compra. Qualquer outro valor fecha-a |
| `LEGAL_APPROVED` | `true` só depois de aprovares a privacidade e as condições de venda |
| `APP_ENV` | `production` só no site verdadeiro. Sem isto, chaves reais são recusadas |

Nas páginas de teste do Netlify, usa só chaves de teste (`sk_test_...` e `pk_test_...`). Se as duas chaves forem de modos diferentes, a loja fica fechada.

## Passos

1. No Stripe, ativa Cartão, MB WAY e Multibanco em **Settings > Payment methods**.
2. Em **Developers > Webhooks**, cria um endereço: `https://<site>/api/stripe-webhook`.
3. Escolhe estes avisos:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `payment_intent.processing`
   - `payment_intent.requires_action`
   - `payment_intent.canceled`
4. Copia o segredo do webhook para `STRIPE_WEBHOOK_SECRET`.
5. No painel do site, em **Encomendas**, define os portes por país.
6. Faz compras de teste com cartão, MB WAY e Multibanco.
7. Só depois põe `STORE_ENABLED=true` no site verdadeiro.

## Como funciona

- O servidor calcula o total em cêntimos. Os preços enviados pelo browser não contam.
- O stock fica reservado 30 minutos, ou até ao prazo da referência Multibanco.
- De 15 em 15 minutos, o site cancela no Stripe as compras vencidas e devolve o stock. Para o fazer à mão: `npm run orders:release`.
- Só um aviso assinado do Stripe, ou uma consulta direta ao Stripe, marca uma encomenda como paga. A equipa não o pode fazer à mão.
- Uma encomenda "A rever" teve um pagamento com valor errado ou sem stock. Vê-a no Stripe antes de a enviar.
- Cancelar uma encomenda paga no painel **não devolve o dinheiro nem o stock**. Faz o reembolso no Stripe e acerta o stock no produto.
