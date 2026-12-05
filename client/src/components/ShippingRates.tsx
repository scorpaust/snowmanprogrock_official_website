import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { countryName } from "@/lib/checkout-text";
import { apiRequest, queryClient } from "@/lib/queryClient";

type Config = { open: boolean; shippingRates: { country: string; amount: number }[] };

// "4,50" -> 450. Devolve null se não for um valor em euros.
export const eurosToCents = (text: string): number | null => {
  const match = text.trim().match(/^(\d{1,3})(?:[.,](\d{1,2}))?$/);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0")) : null;
};

export function ShippingRates() {
  const { toast } = useToast();
  const { data } = useQuery<Config>({ queryKey: ["/api/shop/config"] });
  const [rows, setRows] = useState<{ country: string; euros: string }[]>([]);

  useEffect(() => {
    if (data) setRows(data.shippingRates.map((r) => ({ country: r.country, euros: (r.amount / 100).toFixed(2).replace(".", ",") })));
  }, [data]);

  const save = useMutation({
    mutationFn: (rates: { country: string; amount: number }[]) => apiRequest("PUT", "/api/admin/shipping-rates", rates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shop/config"] });
      toast({ title: "Portes guardados" });
    },
    onError: () => toast({ title: "Não foi possível guardar os portes", variant: "destructive" }),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const rates = rows.map((r) => ({ country: r.country.trim().toUpperCase(), amount: eurosToCents(r.euros) }));
    const valid = rates.every((r) => /^[A-Z]{2}$/.test(r.country) && r.amount !== null);
    if (!valid || new Set(rates.map((r) => r.country)).size !== rates.length) {
      toast({ title: "Confirma os portes", description: "Usa códigos de 2 letras sem repetir (PT, ES) e valores como 4,50.", variant: "destructive" });
      return;
    }
    save.mutate(rates as { country: string; amount: number }[]);
  };

  const change = (i: number, value: Partial<{ country: string; euros: string }>) =>
    setRows(rows.map((r, n) => (n === i ? { ...r, ...value } : r)));
  const label = (code: string) => {
    try {
      return /^[A-Za-z]{2}$/.test(code) ? countryName(code.toUpperCase(), "pt") : "";
    } catch {
      return "";
    }
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Portes por país</CardTitle></CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground" data-testid="text-store-state">
          {data?.open ? "A compra está aberta." : "A compra está fechada."} Só se vendem artigos físicos para os países desta lista.
        </p>
        <form onSubmit={submit} className="space-y-3">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input aria-label="Código do país" className="w-20 uppercase" maxLength={2} placeholder="PT" value={row.country} onChange={(e) => change(i, { country: e.target.value })} data-testid={`input-rate-country-${i}`} />
              <Input aria-label="Portes em euros" className="w-28" inputMode="decimal" placeholder="4,50" value={row.euros} onChange={(e) => change(i, { euros: e.target.value })} data-testid={`input-rate-euros-${i}`} />
              <span className="text-sm text-muted-foreground">€ {label(row.country)}</span>
              <Button type="button" variant="ghost" size="icon" aria-label="Remover país" onClick={() => setRows(rows.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setRows([...rows, { country: "", euros: "" }])} data-testid="button-add-rate"><Plus className="mr-1 h-4 w-4" />Juntar país</Button>
            <Button type="submit" disabled={save.isPending} data-testid="button-save-rates">Guardar portes</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
