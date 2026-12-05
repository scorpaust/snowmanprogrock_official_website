import { useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js/pure";
import { CreditCard, Loader2, LogIn, Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useCart } from "@/hooks/use-cart";
import { useToast } from "@/hooks/use-toast";
import { checkoutText, countryName, formatEuros } from "@/lib/checkout-text";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { normalizeLanguage, routes, type Language } from "@/lib/routes";

let stripePromise: ReturnType<typeof loadStripe> | null = null;
// O Stripe só é carregado quando o cliente chega ao pagamento, com a chave que o servidor indica.
const getStripe = (key?: string) => (stripePromise ??= key ? loadStripe(key) : null);

const ATTEMPT_KEY = "snowman_checkout_attempt";
export const PENDING_ORDER_KEY = "snowman_checkout_order";

// O mesmo pedido usa sempre a mesma chave, mesmo depois de recarregar a página.
function attemptKey(payload: string): string {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) || "{}");
    if (saved.payload === payload) return saved.key;
  } catch {
    // Dados estragados: cria-se uma chave nova.
  }
  const key = crypto.randomUUID();
  sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify({ payload, key }));
  return key;
}

type Config = { open: boolean; stripeKey?: string; shippingRates: { country: string; amount: number }[] };
type Quote = { lines: { productId: string; price: number; total: number }[]; subtotal: number; shipping: number | null; total: number | null; needsShipping: boolean };

function PaymentForm({ language, returnPath, total }: { language: Language; returnPath: string; total: number }) {
  const t = checkoutText[language];
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setProblem("");
    // Se resultar, o Stripe leva o cliente para a confirmação.
    const { error } = await stripe.confirmPayment({
      elements, confirmParams: { return_url: `${window.location.origin}${returnPath}` },
    });
    setProblem(error?.message || t.tryAgain);
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <PaymentElement options={{ layout: "tabs" }} />
      {problem && <p role="alert" className="text-sm text-red-400">{t.paymentFailed}: {problem}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={!stripe || busy} data-testid="button-complete-payment">
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />}
        {busy ? t.working : `${t.pay} ${formatEuros(total, language)}`}
      </Button>
    </form>
  );
}

export default function Checkout({ language = "pt" }: { language?: string }) {
  const lang = normalizeLanguage(language);
  const t = checkoutText[lang];
  const [, navigate] = useLocation();
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const { toast } = useToast();
  const [info, setInfo] = useState({ name: "", email: "", phone: "", street: "", city: "", postalCode: "", country: "" });
  const [payment, setPayment] = useState<{ orderId: string; clientSecret: string; total: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: config } = useQuery<Config>({ queryKey: ["/api/shop/config"] });
  const { data: user, isLoading: userLoading } = useQuery<{ id: string }>({ queryKey: ["/api/customer/me"] });

  const cartItems = items.map((i) => ({ productId: i.product.id, quantity: i.quantity }));
  const { data: quote, error: quoteError, isFetching } = useQuery<Quote>({
    queryKey: ["/api/checkout/quote", JSON.stringify(cartItems), info.country],
    queryFn: async () => (await apiRequest("POST", "/api/checkout/quote", { items: cartItems, ...(info.country && { country: info.country }) })).json(),
    enabled: cartItems.length > 0 && !payment,
    staleTime: 0,
  });

  const errorText = (error: unknown) => (error instanceof ApiError && t.errors[error.message]) || t.tryAgain;
  const set = (field: keyof typeof info) => (e: { target: { value: string } }) => setInfo({ ...info, [field]: e.target.value });
  const needsShipping = quote?.needsShipping ?? items.some((i) => i.product.type !== "digital");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quote || quote.total === null || busy) return;
    setBusy(true);
    const { name, email, phone, ...address } = info;
    const body = { items: cartItems, expectedTotal: quote.total, name, email, ...(phone && { phone }), ...(needsShipping && { address }) };
    const payload = JSON.stringify(body);
    try {
      const res = await apiRequest("POST", "/api/checkout", { ...body, checkoutKey: attemptKey(payload) });
      const order = await res.json();
      sessionStorage.setItem(PENDING_ORDER_KEY, order.orderId);
      setPayment(order);
    } catch (error) {
      // Uma compra expirada precisa de uma chave nova.
      if (error instanceof ApiError && error.message.startsWith("checkout_")) sessionStorage.removeItem(ATTEMPT_KEY);
      toast({ title: t.error, description: errorText(error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const message = (text: string, extra?: React.ReactNode) => (
    <div className="container mx-auto max-w-md px-4 pb-16 pt-24">
      <h1 className="mb-6 text-3xl font-bold" data-testid="text-checkout-title">{t.title}</h1>
      <Card>
        <CardContent className="space-y-4 pt-6">
          <p data-testid="text-checkout-message">{text}</p>
          {extra}
          <Button variant={extra ? "outline" : "default"} className="w-full" onClick={() => navigate(routes.store(lang))} data-testid="button-go-to-shop">{t.goToShop}</Button>
        </CardContent>
      </Card>
    </div>
  );

  if (items.length === 0) return message(t.empty);
  if (config && !config.open) return message(t.closed);
  if (!userLoading && !user) {
    return message(t.loginRequired, (
      <>
        <p className="text-sm text-muted-foreground">{t.loginHint}</p>
        <Button asChild className="w-full"><Link href={routes.auth(lang)} data-testid="button-login-to-checkout"><LogIn className="mr-2 h-4 w-4" />{t.login}</Link></Button>
      </>
    ));
  }

  const field = (id: keyof typeof info, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={info[id]} onChange={set(id)} required disabled={!!payment} data-testid={`input-${id}`} {...props} />
    </div>
  );

  return (
    <div className="container mx-auto max-w-6xl px-4 pb-16 pt-24">
      <h1 className="mb-8 text-3xl font-bold sm:text-4xl" data-testid="text-checkout-title">{t.title}</h1>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-6 lg:order-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2"><ShoppingCart className="h-5 w-5" />{t.cart}</CardTitle>
              {!payment && <Button variant="ghost" size="sm" onClick={clearCart} data-testid="button-clear-cart"><Trash2 className="mr-1 h-4 w-4" />{t.clear}</Button>}
            </CardHeader>
            <CardContent className="space-y-4">
              {items.map(({ product, quantity }) => {
                const names: Record<string, string | null> = { en: product.nameEn, fr: product.nameFr, es: product.nameEs, de: product.nameDe };
                const name = names[lang] || product.name;
                const line = quote?.lines.find((l) => l.productId === product.id);
                const price = line?.price ?? product.price;
                return (
                  <div key={product.id} className="space-y-2" data-testid={`cart-item-${product.id}`}>
                    <div className="flex justify-between gap-4">
                      <p className="font-medium">{name}</p>
                      <p>{formatEuros(price * quantity, lang)}</p>
                    </div>
                    {price !== product.price && <p className="text-sm text-amber-300" data-testid="text-price-changed">{t.priceChanged}</p>}
                    {payment ? <p className="text-sm text-muted-foreground">{t.quantity}: {quantity}</p> : (
                      <div className="flex items-center gap-2">
                        <Button type="button" variant="outline" size="icon" aria-label={`${t.quantity} -1: ${name}`} disabled={quantity <= 1} onClick={() => updateQuantity(product.id, quantity - 1)}><Minus className="h-4 w-4" /></Button>
                        <span aria-label={t.quantity} data-testid={`text-quantity-${product.id}`}>{quantity}</span>
                        <Button type="button" variant="outline" size="icon" aria-label={`${t.quantity} +1: ${name}`} disabled={quantity >= 20} onClick={() => updateQuantity(product.id, quantity + 1)}><Plus className="h-4 w-4" /></Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(product.id)} data-testid={`button-remove-${product.id}`}>{t.remove}</Button>
                      </div>
                    )}
                  </div>
                );
              })}
              <Separator />
              {quoteError ? <p role="alert" className="text-sm text-red-400" data-testid="text-quote-error">{errorText(quoteError)}</p> : (
                <dl className="space-y-2">
                  <div className="flex justify-between text-sm"><dt>{t.subtotal}</dt><dd>{quote ? formatEuros(quote.subtotal, lang) : "…"}</dd></div>
                  <div className="flex justify-between text-sm"><dt>{t.shipping}</dt><dd data-testid="text-shipping">{!quote ? "…" : quote.shipping === null ? t.chooseCountry : quote.shipping === 0 ? t.free : formatEuros(quote.shipping, lang)}</dd></div>
                  <div className="flex justify-between text-lg font-bold"><dt>{t.total}</dt><dd data-testid="text-total-amount">{quote && quote.total !== null ? formatEuros(quote.total, lang) : "…"}</dd></div>
                </dl>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <form onSubmit={submit}>
            <Card>
              <CardHeader><CardTitle>{t.yourData}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {field("name", t.name, { autoComplete: "name", minLength: 2 })}
                {field("email", t.email, { type: "email", autoComplete: "email" })}
                {field("phone", t.phone, { type: "tel", autoComplete: "tel", required: false })}
                {needsShipping && (
                  <fieldset className="space-y-4">
                    <legend className="pt-2 font-semibold">{t.delivery}</legend>
                    {config && config.shippingRates.length === 0 ? <p role="alert" data-testid="text-no-countries">{t.noCountries}</p> : (
                      <>
                        {field("street", t.street, { autoComplete: "street-address", minLength: 3 })}
                        <div className="grid gap-4 sm:grid-cols-2">
                          {field("city", t.city, { autoComplete: "address-level2", minLength: 2 })}
                          {field("postalCode", t.postalCode, { autoComplete: "postal-code", minLength: 3 })}
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="country">{t.country}</Label>
                          <select id="country" required disabled={!!payment} value={info.country} onChange={set("country")} autoComplete="country" data-testid="select-country" className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground">
                            <option value="">{t.chooseCountry}</option>
                            {config?.shippingRates.map((r) => <option key={r.country} value={r.country}>{countryName(r.country, lang)}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                  </fieldset>
                )}
                {!payment && (
                  <Button type="submit" size="lg" className="w-full" disabled={busy || isFetching || !quote || quote.total === null || !!quoteError} data-testid="button-continue-to-payment">
                    {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {busy ? t.working : t.continueToPayment}
                  </Button>
                )}
              </CardContent>
            </Card>
          </form>

          {payment && (
            <Card data-testid="card-payment">
              <CardHeader><CardTitle>{t.payment}</CardTitle></CardHeader>
              <CardContent>
                {getStripe(config?.stripeKey) ? (
                  <Elements stripe={getStripe(config?.stripeKey)} options={{ clientSecret: payment.clientSecret, locale: lang, appearance: { theme: "night" } }}>
                    <PaymentForm language={lang} returnPath={routes.order(lang, payment.orderId)} total={payment.total} />
                  </Elements>
                ) : <p role="alert">{t.errors.store_closed}</p>}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
