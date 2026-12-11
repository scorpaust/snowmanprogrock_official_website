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
  share: {
    title: "Partilhar", on: (n: string) => `Partilhar no ${n}`, onVideo: (n: string) => `Partilhar o vídeo no ${n}`, video: "Partilhar o vídeo",
    copyLink: "Copiar endereço", linkCopied: "Endereço copiado.", native: "Mais opções de partilha",
    textCopied: "Texto copiado. Cola-o na publicação.", copyFailed: "Não foi possível copiar. Copia este texto:",
    preparing: "A preparar a imagem…", instagramMobile: "Escolhe o Instagram no menu. O texto já está copiado.",
    instagramDesktop: "Imagem descarregada e texto copiado. Publica pela app do Instagram.",
    instagramOne: "Só foi possível enviar uma imagem. As restantes estão no site.", failed: "Não foi possível partilhar.",
    pasteTitle: (n: string) => `Publicar no ${n}`, pasteSteps: "Abre o {n} e cola o texto na publicação: Ctrl+V no computador, ou toque longo e Colar no telemóvel.", open: (n: string) => `Abrir o ${n}`, copyAgain: "Copiar de novo", close: "Fechar",
  },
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
  share: {
    title: "Share", on: (n) => `Share on ${n}`, onVideo: (n) => `Share the video on ${n}`, video: "Share the video",
    copyLink: "Copy link", linkCopied: "Link copied.", native: "More sharing options",
    textCopied: "Text copied. Paste it into your post.", copyFailed: "Could not copy. Copy this text:",
    preparing: "Preparing the image…", instagramMobile: "Choose Instagram in the menu. The text is already copied.",
    instagramDesktop: "Image downloaded and text copied. Post it from the Instagram app.",
    instagramOne: "Only one image could be sent. The others are on the website.", failed: "Could not share.",
    pasteTitle: (n) => `Post on ${n}`, pasteSteps: "Open {n} and paste the text into your post: Ctrl+V on a computer, or long-press and Paste on a phone.", open: (n) => `Open ${n}`, copyAgain: "Copy again", close: "Close",
  },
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
  share: {
    title: "Partager", on: (n) => `Partager sur ${n}`, onVideo: (n) => `Partager la vidéo sur ${n}`, video: "Partager la vidéo",
    copyLink: "Copier le lien", linkCopied: "Lien copié.", native: "Plus d'options de partage",
    textCopied: "Texte copié. Collez-le dans votre publication.", copyFailed: "Impossible de copier. Copiez ce texte :",
    preparing: "Préparation de l'image…", instagramMobile: "Choisissez Instagram dans le menu. Le texte est déjà copié.",
    instagramDesktop: "Image téléchargée et texte copié. Publiez depuis l'application Instagram.",
    instagramOne: "Une seule image a pu être envoyée. Les autres sont sur le site.", failed: "Impossible de partager.",
    pasteTitle: (n) => `Publier sur ${n}`, pasteSteps: "Ouvrez {n} et collez le texte dans votre publication : Ctrl+V sur ordinateur, ou appui long puis Coller sur téléphone.", open: (n) => `Ouvrir ${n}`, copyAgain: "Copier à nouveau", close: "Fermer",
  },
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
  share: {
    title: "Compartir", on: (n) => `Compartir en ${n}`, onVideo: (n) => `Compartir el vídeo en ${n}`, video: "Compartir el vídeo",
    copyLink: "Copiar enlace", linkCopied: "Enlace copiado.", native: "Más opciones para compartir",
    textCopied: "Texto copiado. Pégalo en la publicación.", copyFailed: "No se pudo copiar. Copia este texto:",
    preparing: "Preparando la imagen…", instagramMobile: "Elige Instagram en el menú. El texto ya está copiado.",
    instagramDesktop: "Imagen descargada y texto copiado. Publícala desde la app de Instagram.",
    instagramOne: "Solo se pudo enviar una imagen. Las demás están en la web.", failed: "No se pudo compartir.",
    pasteTitle: (n) => `Publicar en ${n}`, pasteSteps: "Abre {n} y pega el texto en la publicación: Ctrl+V en el ordenador, o mantén pulsado y Pegar en el móvil.", open: (n) => `Abrir ${n}`, copyAgain: "Copiar de nuevo", close: "Cerrar",
  },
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
  share: {
    title: "Teilen", on: (n) => `Auf ${n} teilen`, onVideo: (n) => `Video auf ${n} teilen`, video: "Video teilen",
    copyLink: "Link kopieren", linkCopied: "Link kopiert.", native: "Weitere Optionen zum Teilen",
    textCopied: "Text kopiert. Füge ihn in deinen Beitrag ein.", copyFailed: "Kopieren nicht möglich. Kopiere diesen Text:",
    preparing: "Bild wird vorbereitet…", instagramMobile: "Wähle Instagram im Menü. Der Text ist bereits kopiert.",
    instagramDesktop: "Bild heruntergeladen und Text kopiert. Poste es über die Instagram-App.",
    instagramOne: "Es konnte nur ein Bild gesendet werden. Die anderen sind auf der Website.", failed: "Teilen nicht möglich.",
    pasteTitle: (n) => `Auf ${n} posten`, pasteSteps: "Öffne {n} und füge den Text in deinen Beitrag ein: Strg+V am Computer oder lange tippen und Einfügen am Handy.", open: (n) => `${n} öffnen`, copyAgain: "Erneut kopieren", close: "Schließen",
  },
  state: {
    loading: "Wird geladen", error: "Konnte nicht geladen werden.", retry: "Erneut versuchen",
    notFound: "Seite nicht gefunden", notFoundHint: "Die Adresse ist vielleicht falsch oder die Seite existiert nicht mehr.", goHome: "Zur Startseite",
  },
};

export const uiText: Record<Language, UiText> = { pt, en, fr, es, de };
