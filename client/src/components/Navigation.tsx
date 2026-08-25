import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Menu, X, ShoppingCart, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCart } from "@/hooks/use-cart";
import { recognizePublicPath, routes, translatePublicPath, type Language } from "@/lib/routes";
import logoSnowman from "@assets/logo_snowman_transp_GRANDE_White_1760995391367.png";

type UserProfile = {
  id: string;
  name: string;
  avatar: string | null;
};

interface NavigationProps {
  language: Language;
  setLanguage: (lang: Language) => void;
}

export default function Navigation({ language, setLanguage }: NavigationProps) {
  const [location, navigate] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { itemCount } = useCart();
  
  const { data: currentUser } = useQuery<UserProfile>({
    queryKey: ['/api/customer/me'],
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  const menuItems = [
    { key: "home", path: routes.home(language), label: { pt: "Início", en: "Home", fr: "Accueil", es: "Inicio", de: "Startseite" } },
    { key: "band", path: routes.band(language), label: { pt: "Banda", en: "Band", fr: "Groupe", es: "Banda", de: "Band" } },
    { key: "news", path: routes.news(language), label: { pt: "Notícias", en: "News", fr: "Actualités", es: "Noticias", de: "Nachrichten" } },
    { key: "events", path: routes.events(language), label: { pt: "Eventos", en: "Events", fr: "Événements", es: "Eventos", de: "Veranstaltungen" } },
    { key: "gallery", path: routes.gallery(language), label: { pt: "Galeria", en: "Gallery", fr: "Galerie", es: "Galería", de: "Galerie" } },
    { key: "store", path: routes.store(language), label: { pt: "Loja", en: "Store", fr: "Boutique", es: "Tienda", de: "Shop" } },
    { key: "contact", path: routes.contact(language), label: { pt: "Contactos", en: "Contact", fr: "Contact", es: "Contacto", de: "Kontakt" } },
  ];
  const activeRouteKey = recognizePublicPath(location)?.key;

  const languages = [
    { code: "pt", label: "PT", fullName: "Português" },
    { code: "en", label: "EN", fullName: "English" },
    { code: "fr", label: "FR", fullName: "Français" },
    { code: "es", label: "ES", fullName: "Español" },
    { code: "de", label: "DE", fullName: "Deutsch" },
  ];

  const t = (key: any) => key[language as keyof typeof key] || key.pt;

  return (
    <>
      {/* Desktop Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-black/80 border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link href={routes.home(language)} data-testid="link-logo" className="flex-shrink-0">
              <img 
                src={logoSnowman} 
                alt="Snowman" 
                className="h-10 sm:h-12 lg:h-14 w-auto hover-elevate active-elevate-2 transition-all"
              />
            </Link>

            {/* Desktop Menu */}
            <div className="hidden lg:flex items-center gap-4 xl:gap-8">
              {menuItems.map((item) => (
                <Link key={item.path} href={item.path} data-testid={`link-${item.label.en.toLowerCase()}`}>
                  <span
                    className={`text-sm font-medium tracking-wide uppercase transition-colors relative group ${
                      activeRouteKey === item.key
                        ? "text-primary"
                        : "text-gray-300 hover:text-white"
                    }`}
                  >
                    {t(item.label)}
                    {activeRouteKey === item.key && (
                      <span className="absolute -bottom-1 left-0 right-0 h-0.5 bg-primary"></span>
                    )}
                  </span>
                </Link>
              ))}
            </div>

            {/* User, Cart, Language Switcher & Mobile Menu */}
            <div className="flex items-center gap-4">
              {/* User Account Button */}
              <Link href={currentUser ? routes.account(language) : routes.auth(language)} data-testid="link-account">
                {currentUser ? (
                  <Avatar className="h-8 w-8 border border-primary/30 hover:border-primary cursor-pointer transition-colors">
                    <AvatarImage src={currentUser.avatar || undefined} />
                    <AvatarFallback className="bg-primary/20">
                      <User className="h-4 w-4 text-primary" />
                    </AvatarFallback>
                  </Avatar>
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-gray-300 hover:text-white"
                  >
                    <User className="h-5 w-5" />
                  </Button>
                )}
              </Link>

              {/* Cart Button */}
              <Link href={routes.checkout(language)} data-testid="link-cart">
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative text-gray-300 hover:text-white"
                >
                  <ShoppingCart className="h-5 w-5" />
                  {itemCount > 0 && (
                    <Badge
                      variant="destructive"
                      className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
                      data-testid="badge-cart-count"
                    >
                      {itemCount}
                    </Badge>
                  )}
                </Button>
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    data-testid="button-language-toggle"
                    className="text-gray-300 hover:text-white font-semibold uppercase"
                  >
                    {language.toUpperCase()}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-black/95 border-gray-800">
                  {languages.map((lang) => (
                    <DropdownMenuItem
                      key={lang.code}
                      onClick={() => {
                        const nextLanguage = lang.code as Language;
                        const translatedPath = translatePublicPath(location, nextLanguage);
                        setLanguage(nextLanguage);
                        if (translatedPath !== location) navigate(translatedPath);
                      }}
                      className={`cursor-pointer ${
                        language === lang.code ? "text-primary" : "text-gray-300"
                      }`}
                      data-testid={`menu-item-${lang.code}`}
                    >
                      {lang.label} - {lang.fullName}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Mobile Menu Button */}
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden text-gray-300 hover:text-white"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                data-testid="button-mobile-menu"
              >
                {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 bg-black/95 backdrop-blur-lg lg:hidden">
          <div className="flex flex-col items-center justify-center h-full gap-8">
            {menuItems.map((item) => (
              <Link
                key={item.path}
                href={item.path}
                onClick={() => setMobileMenuOpen(false)}
                data-testid={`link-mobile-${item.label.en.toLowerCase()}`}
              >
                <span
                  className={`text-2xl font-semibold tracking-wide uppercase transition-colors ${
                    activeRouteKey === item.key
                      ? "text-primary"
                      : "text-gray-300 hover:text-white"
                  }`}
                >
                  {t(item.label)}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
