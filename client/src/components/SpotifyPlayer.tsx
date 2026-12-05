import { useQuery } from "@tanstack/react-query";
import type { SpotifySettings } from "@shared/schema";
import { ConsentPlaceholder } from "@/components/ConsentBanner";
import { useConsent } from "@/lib/consent";
import type { Language } from "@/lib/routes";

export function SpotifyPlayer({ language }: { language: Language }) {
  const consent = useConsent();
  const { data: settings, isLoading } = useQuery<SpotifySettings | null>({
    queryKey: ["/api/spotify-settings"],
  });

  if (isLoading || !settings || settings.isActive === 0) {
    return null;
  }

  const height = settings.displayType === "banner" ? 152 : 352;
  if (!consent?.media) return <ConsentPlaceholder language={language} service="Spotify" className="min-h-[152px]" />;

  return (
    <div className="w-full" data-testid="spotify-player">
      <iframe
        src={settings.embedUrl}
        title="Spotify"
        width="100%"
        height={height}
        allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        className="rounded-lg border-0"
        data-testid="spotify-iframe"
      />
    </div>
  );
}
