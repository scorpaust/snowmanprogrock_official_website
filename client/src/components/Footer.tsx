import { Link } from "wouter";
import { SiApplemusic, SiBandcamp, SiFacebook, SiInstagram, SiSpotify, SiX, SiYoutube } from "react-icons/si";
import { consentText, openConsentSettings } from "@/lib/consent";
import { legalTitles } from "@/lib/legal-titles";
import { normalizeLanguage, routes } from "@/lib/routes";
import { uiText } from "@/lib/ui-text";
import logoSnowman from "@assets/logo-snowman-160.webp";

const FOLLOW = [
  { name: "Facebook", href: "https://facebook.com/snowmanprogrock", Icon: SiFacebook, id: "facebook" },
  { name: "Instagram", href: "https://instagram.com/snowmanprogrock", Icon: SiInstagram, id: "instagram" },
  { name: "YouTube", href: "https://www.youtube.com/@snowmanprogressiverock4833", Icon: SiYoutube, id: "youtube" },
  { name: "X", href: "https://x.com/snowman50028425", Icon: SiX, id: "x" },
];
const LISTEN = [
  { name: "Spotify", href: "https://open.spotify.com/intl-pt/artist/7CrlODwdYEezWlZ2unZaY2", Icon: SiSpotify, id: "spotify" },
  { name: "Apple Music", href: "https://music.apple.com/us/artist/snowman/1457004194", Icon: SiApplemusic, id: "apple-music" },
  { name: "Bandcamp", href: "https://snowmanprogrock.bandcamp.com", Icon: SiBandcamp, id: "bandcamp" },
];

function Icons({ title, items }: { title: string; items: typeof FOLLOW }) {
  return (
    <div>
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-200">{title}</h2>
      <ul className="flex flex-wrap gap-2">
        {items.map(({ name, href, Icon, id }) => (
          <li key={id}>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={name} data-testid={`link-${id}`}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-gray-300 transition-colors hover:border-primary hover:text-white">
              <Icon className="h-5 w-5" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Footer({ language }: { language: string }) {
  const lang = normalizeLanguage(language);
  const t = uiText[lang].footer;
  return (
    <footer className="border-t border-white/10 bg-black py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3">
          <div>
            <img src={logoSnowman} alt="Snowman" className="mb-4 h-16 w-auto md:h-20" width={160} height={80} loading="lazy" />
            <p className="text-sm text-gray-300">{t.tagline}</p>
          </div>
          <Icons title={t.follow} items={FOLLOW} />
          <Icons title={t.listen} items={LISTEN} />
        </div>
        <div className="mt-12 border-t border-white/10 pt-8 text-center">
          <p className="text-sm text-gray-400">© {new Date().getFullYear()} Snowman. {t.rights}.</p>
          <nav aria-label={t.legal} className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-gray-300">
            <Link href={routes.privacy(lang)} className="py-2 hover:text-white" data-testid="link-privacy">{consentText[lang].privacy}</Link>
            <Link href={routes.terms(lang)} className="py-2 hover:text-white" data-testid="link-terms">{legalTitles[lang].terms}</Link>
            <button type="button" onClick={openConsentSettings} className="py-2 hover:text-white" data-testid="button-cookie-settings">{consentText[lang].settings}</button>
          </nav>
        </div>
      </div>
    </footer>
  );
}
