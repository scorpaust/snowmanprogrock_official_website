import Stripe from "stripe";

let client: Stripe | undefined;

// Só falha quando alguém tenta pagar: o resto do site funciona sem chaves.
export function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured");
  return (client ??= new Stripe(process.env.STRIPE_SECRET_KEY));
}
