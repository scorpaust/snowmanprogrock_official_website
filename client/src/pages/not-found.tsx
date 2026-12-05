import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useSEO } from "@/hooks/use-seo";
import { normalizeLanguage, routes } from "@/lib/routes";
import { uiText } from "@/lib/ui-text";

export default function NotFound({ language = "pt" }: { language?: string }) {
  const lang = normalizeLanguage(language);
  const t = uiText[lang];
  useSEO({ title: t.state.notFound, lang });
  return (
    <section className="flex min-h-[70vh] items-center justify-center px-4 pt-24 text-center">
      <div className="max-w-lg">
        <p className="font-display text-7xl font-extrabold text-primary" aria-hidden>404</p>
        <h1 className="mt-4 text-3xl font-bold" data-testid="text-not-found">{t.state.notFound}</h1>
        <p className="mt-3 text-muted-foreground">{t.state.notFoundHint}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild><Link href={routes.home(lang)}>{t.state.goHome}</Link></Button>
          <Button asChild variant="outline"><Link href={routes.news(lang)}>{t.nav.news}</Link></Button>
          <Button asChild variant="outline"><Link href={routes.store(lang)}>{t.nav.store}</Link></Button>
        </div>
      </div>
    </section>
  );
}
