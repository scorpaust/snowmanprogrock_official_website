import type { Language } from "./routes";

// Textos comuns da interface pública, nos cinco idiomas.
const pt = {
  nav: {
    home: "Início", band: "Banda", news: "Notícias", events: "Concertos", gallery: "Galeria", store: "Loja", contact: "Contactos",
    main: "Navegação principal", skip: "Saltar para o conteúdo", openMenu: "Abrir menu", closeMenu: "Fechar menu",
    login: "Entrar ou criar conta", account: "A minha conta", cart: (n: number) => (n ? `Carrinho, ${n} ${n === 1 ? "artigo" : "artigos"}` : "Carrinho vazio"),
    language: "Idioma",
  },
  footer: { tagline: "Rock progressivo de Portugal", follow: "Segue-nos", listen: "Ouve em", rights: "Todos os direitos reservados", legal: "Informação legal" },
  state: {
    loading: "A carregar", error: "Não foi possível carregar.", retry: "Tentar de novo",
    notFound: "Página não encontrada", notFoundHint: "O endereço pode estar errado, ou a página já não existe.", goHome: "Ir para o início",
  },
};

type UiText = typeof pt;

const en: UiText = {
  nav: {
    home: "Home", band: "Band", news: "News", events: "Shows", gallery: "Gallery", store: "Store", contact: "Contact",
    main: "Main navigation", skip: "Skip to content", openMenu: "Open menu", closeMenu: "Close menu",
    login: "Log in or create an account", account: "My account", cart: (n) => (n ? `Cart, ${n} ${n === 1 ? "item" : "items"}` : "Cart is empty"),
    language: "Language",
  },
  footer: { tagline: "Progressive rock from Portugal", follow: "Follow us", listen: "Listen on", rights: "All rights reserved", legal: "Legal information" },
  state: {
    loading: "Loading", error: "Could not load.", retry: "Try again",
    notFound: "Page not found", notFoundHint: "The address may be wrong, or the page no longer exists.", goHome: "Go to the home page",
  },
};

const fr: UiText = {
  nav: {
    home: "Accueil", band: "Groupe", news: "Actualités", events: "Concerts", gallery: "Galerie", store: "Boutique", contact: "Contact",
    main: "Navigation principale", skip: "Aller au contenu", openMenu: "Ouvrir le menu", closeMenu: "Fermer le menu",
    login: "Se connecter ou créer un compte", account: "Mon compte", cart: (n) => (n ? `Panier, ${n} ${n === 1 ? "article" : "articles"}` : "Panier vide"),
    language: "Langue",
  },
  footer: { tagline: "Rock progressif du Portugal", follow: "Suivez-nous", listen: "Écoutez sur", rights: "Tous droits réservés", legal: "Informations légales" },
  state: {
    loading: "Chargement", error: "Impossible de charger.", retry: "Réessayer",
    notFound: "Page introuvable", notFoundHint: "L'adresse est peut-être erronée, ou la page n'existe plus.", goHome: "Aller à l'accueil",
  },
};

const es: UiText = {
  nav: {
    home: "Inicio", band: "Banda", news: "Noticias", events: "Conciertos", gallery: "Galería", store: "Tienda", contact: "Contacto",
    main: "Navegación principal", skip: "Saltar al contenido", openMenu: "Abrir menú", closeMenu: "Cerrar menú",
    login: "Iniciar sesión o crear cuenta", account: "Mi cuenta", cart: (n) => (n ? `Carrito, ${n} ${n === 1 ? "artículo" : "artículos"}` : "Carrito vacío"),
    language: "Idioma",
  },
  footer: { tagline: "Rock progresivo de Portugal", follow: "Síguenos", listen: "Escucha en", rights: "Todos los derechos reservados", legal: "Información legal" },
  state: {
    loading: "Cargando", error: "No se pudo cargar.", retry: "Intentar de nuevo",
    notFound: "Página no encontrada", notFoundHint: "La dirección puede ser incorrecta o la página ya no existe.", goHome: "Ir al inicio",
  },
};

const de: UiText = {
  nav: {
    home: "Start", band: "Band", news: "Neuigkeiten", events: "Konzerte", gallery: "Galerie", store: "Shop", contact: "Kontakt",
    main: "Hauptnavigation", skip: "Zum Inhalt springen", openMenu: "Menü öffnen", closeMenu: "Menü schließen",
    login: "Anmelden oder Konto erstellen", account: "Mein Konto", cart: (n) => (n ? `Warenkorb, ${n} ${n === 1 ? "Artikel" : "Artikel"}` : "Warenkorb leer"),
    language: "Sprache",
  },
  footer: { tagline: "Progressive Rock aus Portugal", follow: "Folgen Sie uns", listen: "Hören auf", rights: "Alle Rechte vorbehalten", legal: "Rechtliches" },
  state: {
    loading: "Wird geladen", error: "Konnte nicht geladen werden.", retry: "Erneut versuchen",
    notFound: "Seite nicht gefunden", notFoundHint: "Die Adresse ist vielleicht falsch oder die Seite existiert nicht mehr.", goHome: "Zur Startseite",
  },
};

export const uiText: Record<Language, UiText> = { pt, en, fr, es, de };
