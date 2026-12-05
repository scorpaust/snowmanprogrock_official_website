import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { CheckCircle, Clock, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useCart } from "@/hooks/use-cart";
import { checkoutText, countryName, formatEuros } from "@/lib/checkout-text";
import { normalizeLanguage, routes } from "@/lib/routes";
import { PENDING_ORDER_KEY } from "./Checkout";

type Order = {
  id: string; orderNumber: string; customerName: string; customerEmail: string; customerPhone: string | null;
  shippingAddress: string | null; shippingAmount: number; totalAmount: number; status: string;
};
type OrderItem = { id: string; productId: string; productName: string; quantity: number; price: number };

const PAID = ["paid", "processing", "shipped", "completed"];
// Pagamento aceite, ou à espera (por exemplo, Multibanco).
const ACCEPTED = ["succeeded", "processing", "pending"];

export default function OrderConfirmation({ language = "pt" }: { language?: string }) {
  const { orderId } = useParams<{ orderId: string }>();
  const lang = normalizeLanguage(language);
  const t = checkoutText[lang];
  const { clearCart } = useCart();

  const { data: order, isLoading } = useQuery<Order>({
    queryKey: ["/api/orders", orderId],
    enabled: !!orderId,
    refetchInterval: (query) => (query.state.data?.status === "pending" ? 5000 : false),
  });
  const { data: items = [] } = useQuery<OrderItem[]>({ queryKey: ["/api/orders", orderId, "items"], enabled: !!order });

  useEffect(() => {
    if (!order || sessionStorage.getItem(PENDING_ORDER_KEY) !== order.id) return;
    const redirect = new URLSearchParams(window.location.search).get("redirect_status") ?? "";
    if (PAID.includes(order.status) || (order.status === "pending" && ACCEPTED.includes(redirect))) {
      sessionStorage.removeItem(PENDING_ORDER_KEY);
      clearCart();
    }
  }, [order?.id, order?.status]);

  if (isLoading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loader-order" /></div>;
  }

  if (!order) {
    return (
      <div className="container mx-auto max-w-lg px-4 pb-16 pt-24 text-center">
        <XCircle className="mx-auto mb-4 h-16 w-16 text-red-400" />
        <h1 className="mb-2 text-2xl font-bold" data-testid="text-order-not-found">{t.order.notFound}</h1>
        <p className="mb-6 text-muted-foreground">{t.order.notFoundHint}</p>
        <Button asChild><Link href={routes.store(lang)} data-testid="button-back-to-store">{t.order.back}</Link></Button>
      </div>
    );
  }

  const state = PAID.includes(order.status) ? "paid" : order.status === "pending" ? "pending" : "cancelled";
  const Icon = { paid: CheckCircle, pending: Clock, cancelled: XCircle }[state];
  let address: string | null = order.shippingAddress;
  try {
    const a = JSON.parse(order.shippingAddress || "null");
    if (a) address = [a.street, `${a.postalCode} ${a.city}`, countryName(a.country, lang)].join("\n");
  } catch {
    // Encomendas antigas guardavam a morada como texto.
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 pb-16 pt-24">
      <div className="mb-8 text-center" aria-live="polite">
        <Icon className="mx-auto mb-4 h-16 w-16 text-primary" />
        <h1 className="text-3xl font-bold" data-testid={`text-order-${state}`}>{t.order[state]}</h1>
        <p className="mt-2 text-muted-foreground">{t.order[`${state}Hint`]}</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{t.order.details}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p>{t.order.number}: <strong data-testid="text-order-number">{order.orderNumber}</strong></p>
            <p data-testid="text-order-status">{t.order.status[order.status] ?? order.status}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t.order.customer}</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p>{order.customerName}</p>
            <p className="break-all">{order.customerEmail}</p>
            {order.customerPhone && <p>{order.customerPhone}</p>}
            {address && <p className="whitespace-pre-line" data-testid="text-shipping-address">{address}</p>}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader><CardTitle>{t.order.items}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="flex justify-between gap-4" data-testid={`item-${item.productId}`}>
              <div>
                <p className="font-medium">{item.productName}</p>
                <p className="text-sm text-muted-foreground">{t.quantity}: {item.quantity} · {t.order.unitPrice}: {formatEuros(item.price, lang)}</p>
              </div>
              <p className="font-bold" data-testid={`text-item-total-${item.productId}`}>{formatEuros(item.price * item.quantity, lang)}</p>
            </div>
          ))}
          <Separator />
          <div className="flex justify-between text-sm"><span>{t.shipping}</span><span>{order.shippingAmount ? formatEuros(order.shippingAmount, lang) : t.free}</span></div>
          <div className="flex justify-between text-lg font-bold"><span>{t.total}</span><span data-testid="text-order-total">{formatEuros(order.totalAmount, lang)}</span></div>
        </CardContent>
      </Card>

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button asChild><Link href={routes.account(lang)}>{t.order.myAccount}</Link></Button>
        <Button asChild variant="outline"><Link href={routes.store(lang)}>{t.order.back}</Link></Button>
      </div>
    </div>
  );
}
