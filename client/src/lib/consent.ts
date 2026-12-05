import { useEffect, useState } from "react";
import type { Language } from "./routes";

// "analytics": Google Analytics. "media": vídeos do YouTube e música do Spotify.
export type Consent = { analytics: boolean; media: boolean };

const KEY = "snowman_consent_v1";
const EVENT = "consent:changed";
const OPEN = "consent:open";

export function readConsent(): Consent | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    return saved && typeof saved.analytics === "boolean" && typeof saved.media === "boolean" ? saved : null;
  } catch {
    return null;
  }
}

export function saveConsent(consent: Consent) {
  localStorage.setItem(KEY, JSON.stringify({ ...consent, at: new Date().toISOString() }));
  window.dispatchEvent(new Event(EVENT));
}

export const openConsentSettings = () => window.dispatchEvent(new Event(OPEN));

export function useConsent(): Consent | null {
  const [consent, setConsent] = useState(readConsent);
  useEffect(() => {
    const update = () => setConsent(readConsent());
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return consent;
}

export function useConsentSettingsRequest(open: () => void) {
  useEffect(() => {
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, [open]);
}

export const consentText: Record<Language, {
  title: string; body: string; acceptAll: string; rejectAll: string; customize: string; save: string;
  analytics: string; analyticsHint: string; media: string; mediaHint: string; settings: string; privacy: string;
  blocked: (service: string) => string; show: string;
}> = {
  pt: {
    title: "Cookies e conteúdos externos",
    body: "Usamos o Google Analytics para perceber que páginas são vistas, e mostramos vídeos do YouTube e música do Spotify. Estes serviços recebem dados do teu browser. Só os ativamos se aceitares.",
    acceptAll: "Aceitar tudo", rejectAll: "Recusar", customize: "Escolher", save: "Guardar escolha",
    analytics: "Estatísticas (Google Analytics)", analyticsHint: "Visitas e páginas vistas, sem identificar quem és.",
    media: "Vídeos e música (YouTube, Spotify)", mediaHint: "Mostra os leitores destes serviços nas páginas.",
    settings: "Preferências de cookies", privacy: "Política de privacidade",
    blocked: (s) => `Este conteúdo vem do ${s}. Para o ver, aceita vídeos e música.`, show: "Mostrar",
  },
  en: {
    title: "Cookies and external content",
    body: "We use Google Analytics to understand which pages are visited, and we show videos from YouTube and music from Spotify. These services receive data from your browser. We only turn them on if you accept.",
    acceptAll: "Accept all", rejectAll: "Reject", customize: "Choose", save: "Save choice",
    analytics: "Statistics (Google Analytics)", analyticsHint: "Visits and pages viewed, without identifying you.",
    media: "Videos and music (YouTube, Spotify)", mediaHint: "Shows these services' players on the pages.",
    settings: "Cookie preferences", privacy: "Privacy policy",
    blocked: (s) => `This content comes from ${s}. To see it, accept videos and music.`, show: "Show",
  },
  fr: {
    title: "Cookies et contenus externes",
    body: "Nous utilisons Google Analytics pour savoir quelles pages sont consultées, et nous affichons des vidéos YouTube et de la musique Spotify. Ces services reçoivent des données de votre navigateur. Nous ne les activons que si vous acceptez.",
    acceptAll: "Tout accepter", rejectAll: "Refuser", customize: "Choisir", save: "Enregistrer",
    analytics: "Statistiques (Google Analytics)", analyticsHint: "Visites et pages vues, sans vous identifier.",
    media: "Vidéos et musique (YouTube, Spotify)", mediaHint: "Affiche les lecteurs de ces services.",
    settings: "Préférences de cookies", privacy: "Politique de confidentialité",
    blocked: (s) => `Ce contenu vient de ${s}. Pour le voir, acceptez les vidéos et la musique.`, show: "Afficher",
  },
  es: {
    title: "Cookies y contenidos externos",
    body: "Usamos Google Analytics para saber qué páginas se visitan, y mostramos vídeos de YouTube y música de Spotify. Estos servicios reciben datos de tu navegador. Solo los activamos si aceptas.",
    acceptAll: "Aceptar todo", rejectAll: "Rechazar", customize: "Elegir", save: "Guardar elección",
    analytics: "Estadísticas (Google Analytics)", analyticsHint: "Visitas y páginas vistas, sin identificarte.",
    media: "Vídeos y música (YouTube, Spotify)", mediaHint: "Muestra los reproductores de estos servicios.",
    settings: "Preferencias de cookies", privacy: "Política de privacidad",
    blocked: (s) => `Este contenido viene de ${s}. Para verlo, acepta vídeos y música.`, show: "Mostrar",
  },
  de: {
    title: "Cookies und externe Inhalte",
    body: "Wir nutzen Google Analytics, um zu sehen, welche Seiten besucht werden, und zeigen Videos von YouTube und Musik von Spotify. Diese Dienste erhalten Daten von Ihrem Browser. Wir aktivieren sie nur mit Ihrer Zustimmung.",
    acceptAll: "Alle akzeptieren", rejectAll: "Ablehnen", customize: "Auswählen", save: "Auswahl speichern",
    analytics: "Statistik (Google Analytics)", analyticsHint: "Besuche und Seitenaufrufe, ohne Sie zu identifizieren.",
    media: "Videos und Musik (YouTube, Spotify)", mediaHint: "Zeigt die Player dieser Dienste an.",
    settings: "Cookie-Einstellungen", privacy: "Datenschutzerklärung",
    blocked: (s) => `Dieser Inhalt stammt von ${s}. Um ihn zu sehen, akzeptieren Sie Videos und Musik.`, show: "Anzeigen",
  },
};
