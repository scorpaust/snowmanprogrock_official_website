import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { normalizeLanguage } from "@/lib/routes";
import { uiText } from "@/lib/ui-text";

// Os três estados de uma página que pede dados: a carregar, erro, vazio.
export function LoadingState({ language, rows = 3 }: { language: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4" data-testid="state-loading">
      <span className="sr-only">{uiText[normalizeLanguage(language)].state.loading}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="h-24 animate-pulse rounded-lg bg-card" />
      ))}
    </div>
  );
}

export function ErrorState({ language, onRetry }: { language: string; onRetry: () => void }) {
  const t = uiText[normalizeLanguage(language)].state;
  return (
    <div role="alert" className="flex flex-col items-center gap-4 rounded-lg border border-border bg-card px-6 py-12 text-center" data-testid="state-error">
      <AlertTriangle className="h-8 w-8 text-amber-300" aria-hidden />
      <p>{t.error}</p>
      <Button onClick={onRetry} variant="outline" data-testid="button-retry">{t.retry}</Button>
    </div>
  );
}

export function EmptyState({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-16 text-center text-muted-foreground" data-testid="state-empty">
      {icon}
      <div>{children}</div>
    </div>
  );
}

/** Escolhe o estado certo a partir de um pedido do React Query. */
export function QueryState({ query, language, isEmpty, empty, children, rows }: {
  query: { isLoading: boolean; isError: boolean; refetch: () => unknown };
  language: string;
  isEmpty: boolean;
  empty: ReactNode;
  children: ReactNode;
  rows?: number;
}) {
  if (query.isLoading) return <LoadingState language={language} rows={rows} />;
  if (query.isError) return <ErrorState language={language} onRetry={() => query.refetch()} />;
  if (isEmpty) return <EmptyState>{empty}</EmptyState>;
  return <>{children}</>;
}

/** Página inteira com erro, para quando os dados principais não chegam. */
export function ErrorPage({ language, onRetry }: { language: string; onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 pb-16 pt-28">
      <ErrorState language={language} onRetry={onRetry} />
    </div>
  );
}
