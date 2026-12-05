// Google Analytics: só carrega depois de o visitante aceitar estatísticas.
declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

const id = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined;
let loaded = false;

export function setAnalyticsConsent(allowed: boolean) {
  if (!id) return;
  // O Google lê esta marca: com ela, não envia nada.
  (window as unknown as Record<string, boolean>)[`ga-disable-${id}`] = !allowed;
  if (!allowed || loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  // Sem código embutido na página: as regras de segurança do site não o permitiriam.
  window.gtag = function gtag() {
    // O gtag do Google espera o objeto "arguments", não uma lista.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", id, { anonymize_ip: true });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(script);
}

export const trackPageView = (url: string) => {
  if (!loaded || !id) return;
  window.gtag("config", id, { page_path: url });
};

export const trackEvent = (action: string, category?: string, label?: string, value?: number) => {
  if (!loaded) return;
  window.gtag("event", action, { event_category: category, event_label: label, value });
};
