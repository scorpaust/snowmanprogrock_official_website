import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Menu, ShoppingCart, User, X } from "lucide-react";
import { imageUrl } from "@/components/ContentImage";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCart } from "@/hooks/use-cart";
import { recognizePublicPath, routes, translatePublicPath, type Language } from "@/lib/routes";
import { uiText } from "@/lib/ui-text";
import logoSnowman from "@assets/logo-snowman-160.webp";

type UserProfile = { id: string; name: string; avatar: string | null };

const LANGUAGES: { code: Language; name: string }[] = [
  { code: "pt", name: "Português" },
  { code: "en", name: "English" },
  { code: "fr", name: "Français" },
  { code: "es", name: "Español" },
  { code: "de", name: "Deutsch" },
];
const KEYS = ["home", "band", "news", "events", "gallery", "store", "contact"] as const;

export default function Navigation({ language, setLanguage }: { language: Language; setLanguage: (lang: Language) => void }) {
  const t = uiText[language].nav;
  const [location, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const { itemCount } = useCart();
  const { data: user } = useQuery<UserProfile>({ queryKey: ["/api/customer/me"], retry: false, staleTime: 0, gcTime: 0 });
  const active = recognizePublicPath(location)?.key;

  // Fecha ao mudar de página.
  useEffect(() => setOpen(false), [location]);

  // Menu do telemóvel: Esc fecha, a página por trás não se desloca, o foco entra e volta.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    firstLink.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const links = (mobile: boolean) => KEYS.map((key, i) => (
    <Link
      key={key}
      href={routes[key](language)}
      ref={mobile && i === 0 ? firstLink : undefined}
      aria-current={active === key ? "page" : undefined}
      data-testid={`link-${mobile ? "mobile-" : ""}${key}`}
      className={mobile
        ? `font-display text-3xl font-semibold uppercase tracking-wide ${active === key ? "text-primary" : "text-gray-200 hover:text-white"}`
        : `relative py-2 text-sm font-medium uppercase tracking-wide transition-colors ${active === key ? "text-white after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:bg-primary" : "text-gray-300 hover:text-white"}`}
    >
      {t[key]}
    </Link>
  ));

  return (
    <>
      <a href="#conteudo" className="sr-only z-[70] rounded-md bg-primary px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {t.skip}
      </a>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-black/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href={routes.home(language)} data-testid="link-logo" className="shrink-0">
            <img src={logoSnowman} alt="Snowman" className="h-10 w-auto sm:h-12" width={96} height={48} />
          </Link>

          <nav aria-label={t.main} className="hidden items-center gap-6 lg:flex xl:gap-8">{links(false)}</nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" asChild>
              <Link href={user ? routes.account(language) : routes.auth(language)} aria-label={user ? t.account : t.login} data-testid="link-account">
                {user ? (
                  <Avatar className="h-8 w-8 border border-primary/40">
                    <AvatarImage src={user.avatar ? imageUrl(user.avatar, 400) : undefined} alt="" />
                    <AvatarFallback className="bg-primary/20"><User className="h-4 w-4" aria-hidden /></AvatarFallback>
                  </Avatar>
                ) : <User className="h-5 w-5" aria-hidden />}
              </Link>
            </Button>

            <Button variant="ghost" size="icon" asChild className="relative">
              <Link href={routes.checkout(language)} aria-label={t.cart(itemCount)} data-testid="link-cart">
                <ShoppingCart className="h-5 w-5" aria-hidden />
                {itemCount > 0 && (
                  <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-white" data-testid="badge-cart-count">
                    {itemCount}
                  </span>
                )}
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="font-semibold uppercase" aria-label={`${language.toUpperCase()}, ${t.language}: ${LANGUAGES.find((l) => l.code === language)?.name}`} data-testid="button-language-toggle">
                  {language}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {LANGUAGES.map((l) => (
                  <DropdownMenuItem
                    key={l.code}
                    lang={l.code}
                    onSelect={() => {
                      const next = translatePublicPath(location, l.code);
                      setLanguage(l.code);
                      if (next !== location) navigate(next);
                    }}
                    className={language === l.code ? "text-primary" : ""}
                    data-testid={`menu-item-${l.code}`}
                  >
                    {l.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              ref={menuButton}
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-controls="menu-movel"
              aria-label={open ? t.closeMenu : t.openMenu}
              data-testid="button-mobile-menu"
            >
              {open ? <X className="h-6 w-6" aria-hidden /> : <Menu className="h-6 w-6" aria-hidden />}
            </Button>
          </div>
        </div>
      </header>

      {open && (
        <nav id="menu-movel" aria-label={t.main} className="fixed inset-0 top-16 z-40 flex flex-col items-center justify-center gap-7 bg-black lg:hidden">
          {links(true)}
        </nav>
      )}
    </>
  );
}
