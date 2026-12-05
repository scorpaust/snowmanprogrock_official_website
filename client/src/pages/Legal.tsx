import { useSEO } from "@/hooks/use-seo";
import { legalHasBlanks, legalText, legalTitles } from "@/lib/legal-text";
import { normalizeLanguage, routes } from "@/lib/routes";

export default function Legal({ language, page }: { language: string; page: "privacy" | "terms" }) {
  const lang = normalizeLanguage(language);
  const title = legalTitles[lang][page];
  useSEO({ title, url: routes[page](lang), lang });

  return (
    <article className="container mx-auto max-w-3xl px-4 pb-16 pt-24">
      <h1 className="mb-4 text-3xl font-bold sm:text-4xl" data-testid="text-legal-title">{title}</h1>
      {legalHasBlanks && (
        <p role="note" className="mb-8 rounded-md border border-amber-400 p-3 text-sm text-amber-300" data-testid="text-legal-draft">
          {legalTitles[lang].draft}
        </p>
      )}
      {legalText[lang][page].map((section) => (
        <section key={section.heading} className="mb-8">
          <h2 className="mb-3 text-xl font-semibold">{section.heading}</h2>
          {section.body.length > 1 ? (
            <ul className="list-disc space-y-2 pl-5 text-muted-foreground">{section.body.map((p) => <li key={p}>{p}</li>)}</ul>
          ) : (
            <p className="text-muted-foreground">{section.body[0]}</p>
          )}
        </section>
      ))}
    </article>
  );
}
