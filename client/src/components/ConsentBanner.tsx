import { useCallback, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { consentText, readConsent, saveConsent, useConsent, useConsentSettingsRequest, type Consent } from "@/lib/consent";
import { routes, type Language } from "@/lib/routes";

export function ConsentBanner({ language }: { language: Language }) {
  const t = consentText[language];
  const consent = useConsent();
  const [forced, setForced] = useState(false);
  const [custom, setCustom] = useState(false);
  const [choice, setChoice] = useState<Consent>(() => readConsent() ?? { analytics: false, media: false });

  useConsentSettingsRequest(useCallback(() => {
    setChoice(readConsent() ?? { analytics: false, media: false });
    setCustom(true);
    setForced(true);
  }, []));

  if (consent && !forced) return null;
  const decide = (c: Consent) => {
    saveConsent(c);
    setForced(false);
    setCustom(false);
  };

  return (
    <section
      role="dialog"
      aria-labelledby="consent-title"
      aria-describedby="consent-body"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-neutral-950 p-4 sm:p-6"
      data-testid="consent-banner"
    >
      <div className="mx-auto max-w-5xl space-y-4">
        <h2 id="consent-title" className="text-lg font-semibold">{t.title}</h2>
        <p id="consent-body" className="text-sm text-muted-foreground">
          {t.body} <Link href={routes.privacy(language)} className="underline">{t.privacy}</Link>
        </p>
        {custom && (
          <div className="space-y-3">
            {(["analytics", "media"] as const).map((key) => (
              <label key={key} className="flex items-start gap-3">
                <Switch checked={choice[key]} onCheckedChange={(v) => setChoice({ ...choice, [key]: v })} data-testid={`switch-consent-${key}`} />
                <span>
                  <span className="block text-sm font-medium">{t[key]}</span>
                  <span className="block text-xs text-muted-foreground">{t[`${key}Hint`]}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        {/* As duas escolhas principais têm o mesmo destaque. */}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => decide({ analytics: false, media: false })} variant="secondary" data-testid="button-consent-reject">{t.rejectAll}</Button>
          <Button onClick={() => decide({ analytics: true, media: true })} variant="secondary" data-testid="button-consent-accept">{t.acceptAll}</Button>
          {custom
            ? <Button onClick={() => decide(choice)} variant="outline" data-testid="button-consent-save">{t.save}</Button>
            : <Button onClick={() => setCustom(true)} variant="ghost" data-testid="button-consent-customize">{t.customize}</Button>}
        </div>
      </div>
    </section>
  );
}

// No lugar de um leitor externo, enquanto não houver consentimento.
export function ConsentPlaceholder({ language, service, className = "" }: { language: Language; service: string; className?: string }) {
  const t = consentText[language];
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-card p-6 text-center ${className}`} data-testid="consent-placeholder">
      <p className="text-sm text-muted-foreground">{t.blocked(service)}</p>
      <Button size="sm" variant="outline" onClick={() => saveConsent({ ...(readConsent() ?? { analytics: false }), media: true })}>{t.show}</Button>
    </div>
  );
}
