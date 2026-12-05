import type { Language } from "./routes";

// RASCUNHOS por aprovar. Os campos [A PREENCHER: ...] (já não há nenhum) têm de ser completados pelo responsável.
// A loja só abre com LEGAL_APPROVED=true no servidor.
export { legalTitles } from "./legal-titles";

export type Section = { heading: string; body: string[] };
const EMAIL = "snowmanprogrock@gmail.com";
// Quem vende e responde pelos dados, em cada idioma.
const SELLER: Record<Language, string> = {
  pt: `Snowman, representados por Dinis Miguel Costa (NIF 176 280 340), com sede em Almada, Portugal · ${EMAIL}`,
  en: `Snowman, represented by Dinis Miguel Costa (Portuguese tax number 176 280 340), based in Almada, Portugal · ${EMAIL}`,
  fr: `Snowman, représentés par Dinis Miguel Costa (NIF portugais 176 280 340), basés à Almada, Portugal · ${EMAIL}`,
  es: `Snowman, representados por Dinis Miguel Costa (NIF portugués 176 280 340), con sede en Almada, Portugal · ${EMAIL}`,
  de: `Snowman, vertreten durch Dinis Miguel Costa (portugiesische Steuernummer 176 280 340), mit Sitz in Almada, Portugal · ${EMAIL}`,
};
// Almada pertence à Área Metropolitana de Lisboa.
const RAL_NAME = "Centro de Arbitragem de Conflitos de Consumo de Lisboa (www.centroarbitragemlisboa.pt)";

export const legalText: Record<Language, { privacy: Section[]; terms: Section[] }> = {
  pt: {
    privacy: [
      { heading: "Quem é responsável", body: [`O responsável pelos teus dados é: ${SELLER.pt}.`] },
      { heading: "Que dados tratamos e porquê", body: [
        "Mensagens do formulário de contacto (nome, email, telefone e mensagem), para te responder.",
        "Conta de cliente (nome, email, palavra-passe cifrada e os dados de perfil que escolheres), para gerires as tuas compras e comentários.",
        "Encomendas (nome, email, telefone, morada de entrega e artigos), para cumprir a venda e as obrigações fiscais.",
        "Comentários, que só ficam públicos depois de aprovados.",
      ] },
      { heading: "Serviços externos", body: [
        "Pagamentos: Stripe. Os dados do cartão vão diretamente para a Stripe e nunca passam por nós.",
        "Alojamento: Netlify (site e ficheiros) e Neon (base de dados).",
        "Só com o teu consentimento: Google Analytics (estatísticas), YouTube e Spotify (leitores). Podes mudar a escolha em \"Preferências de cookies\", no rodapé.",
      ] },
      { heading: "Quanto tempo guardamos", body: [
        `Contactos: 2 anos. Encomendas: o prazo exigido pela lei fiscal. Conta: até a apagares.`,
      ] },
      { heading: "Os teus direitos", body: [
        "Podes pedir acesso, correção, apagamento, limitação ou portabilidade dos teus dados, e opor-te ao tratamento, por email.",
        "Podes apresentar queixa à Comissão Nacional de Proteção de Dados (www.cnpd.pt).",
      ] },
    ],
    terms: [
      { heading: "Vendedor", body: [SELLER.pt] },
      { heading: "Preços e pagamento", body: [
        "Os preços estão em euros e incluem IVA à taxa legal, quando aplicável. Os portes aparecem antes do pagamento.",
        "Aceitamos cartão, MB WAY e Multibanco, através da Stripe. Uma referência Multibanco por pagar dentro do prazo cancela a encomenda.",
      ] },
      { heading: "Entrega", body: [`Artigos físicos: enviamos para os países indicados no checkout, normalmente em 3 a 7 dias úteis depois de confirmado o pagamento. Música digital: fica disponível na tua área de cliente logo que o pagamento é confirmado, com 5 downloads.`] },
      { heading: "Direito de livre resolução", body: [
        "Tens 14 dias após a receção de um artigo físico para desistir da compra, sem dar motivo, avisando-nos por email. Devolvemos o valor pago, incluindo os portes de envio normais, até 14 dias depois de recebermos o artigo de volta.",
        "Música digital: ao pedires o download, aceitas que o fornecimento começa logo e que perdes o direito de livre resolução a partir desse momento.",
      ] },
      { heading: "Garantia", body: ["Os artigos físicos têm a garantia legal de conformidade. Se algo chegar com defeito, contacta-nos."] },
      { heading: "Reclamações e litígios", body: [
        "Livro de Reclamações Eletrónico: www.livroreclamacoes.pt.",
        `Em caso de litígio, podes recorrer ao ${RAL_NAME}. Mais informação em www.consumidor.gov.pt.`,
      ] },
    ],
  },
  en: {
    privacy: [
      { heading: "Who is responsible", body: [`The controller of your data is: ${SELLER.en}.`] },
      { heading: "What data we process and why", body: [
        "Contact form messages (name, email, phone and message), to reply to you.",
        "Customer account (name, email, encrypted password and the profile data you choose), to manage your purchases and comments.",
        "Orders (name, email, phone, delivery address and items), to fulfil the sale and meet tax obligations.",
        "Comments, which only become public after approval.",
      ] },
      { heading: "External services", body: [
        "Payments: Stripe. Card details go directly to Stripe and never pass through us.",
        "Hosting: Netlify (site and files) and Neon (database).",
        "Only with your consent: Google Analytics (statistics), YouTube and Spotify (players). You can change your choice in \"Cookie preferences\" in the footer.",
      ] },
      { heading: "How long we keep data", body: [`Contacts: 2 years. Orders: the period required by tax law. Account: until you delete it.`] },
      { heading: "Your rights", body: [
        "You can ask for access, correction, erasure, restriction or portability of your data, and object to processing, by email.",
        "You can complain to the Portuguese data protection authority (www.cnpd.pt).",
      ] },
    ],
    terms: [
      { heading: "Seller", body: [SELLER.en] },
      { heading: "Prices and payment", body: [
        "Prices are in euros and include VAT where applicable. Shipping costs are shown before payment.",
        "We accept card, MB WAY and Multibanco through Stripe. A Multibanco reference not paid in time cancels the order.",
      ] },
      { heading: "Delivery", body: [`Physical items: we ship to the countries listed at checkout, usually within 3 to 7 working days after payment is confirmed. Digital music: available in your account as soon as payment is confirmed, with 5 downloads.`] },
      { heading: "Right of withdrawal", body: [
        "You have 14 days after receiving a physical item to withdraw from the purchase without giving a reason, by telling us by email. We refund the amount paid, including standard shipping, within 14 days of receiving the item back.",
        "Digital music: by requesting the download, you agree that supply starts immediately and that you lose the right of withdrawal from that moment.",
      ] },
      { heading: "Guarantee", body: ["Physical items have the legal guarantee of conformity. If something arrives faulty, contact us."] },
      { heading: "Complaints and disputes", body: [
        "Portuguese electronic complaints book: www.livroreclamacoes.pt.",
        `In case of dispute, you can turn to the Lisbon consumer arbitration centre, ${RAL_NAME}. More information at www.consumidor.gov.pt.`,
      ] },
    ],
  },
  fr: {
    privacy: [
      { heading: "Responsable", body: [`Le responsable de vos données est : ${SELLER.fr}.`] },
      { heading: "Données traitées et finalités", body: [
        "Messages du formulaire de contact (nom, e-mail, téléphone, message), pour vous répondre.",
        "Compte client (nom, e-mail, mot de passe chiffré, données de profil choisies), pour gérer vos achats et commentaires.",
        "Commandes (nom, e-mail, téléphone, adresse de livraison, articles), pour exécuter la vente et respecter les obligations fiscales.",
        "Commentaires, publics seulement après approbation.",
      ] },
      { heading: "Services externes", body: [
        "Paiements : Stripe. Les données de carte vont directement chez Stripe.",
        "Hébergement : Netlify (site et fichiers) et Neon (base de données).",
        "Uniquement avec votre accord : Google Analytics, YouTube et Spotify. Vous pouvez changer votre choix dans « Préférences de cookies », en bas de page.",
      ] },
      { heading: "Durée de conservation", body: [`Contacts : 2 ans. Commandes : durée exigée par la loi fiscale. Compte : jusqu'à sa suppression.`] },
      { heading: "Vos droits", body: [
        "Vous pouvez demander l'accès, la rectification, l'effacement, la limitation ou la portabilité de vos données, et vous opposer au traitement, par e-mail.",
        "Vous pouvez saisir l'autorité portugaise de protection des données (www.cnpd.pt).",
      ] },
    ],
    terms: [
      { heading: "Vendeur", body: [SELLER.fr] },
      { heading: "Prix et paiement", body: [
        "Les prix sont en euros, TVA comprise le cas échéant. Les frais de port sont affichés avant le paiement.",
        "Nous acceptons la carte, MB WAY et Multibanco via Stripe. Une référence Multibanco non payée à temps annule la commande.",
      ] },
      { heading: "Livraison", body: [`Articles physiques : envoi vers les pays indiqués au paiement, généralement sous 3 à 7 jours ouvrés après confirmation du paiement. Musique numérique : disponible dans votre compte dès confirmation du paiement, avec 5 téléchargements.`] },
      { heading: "Droit de rétractation", body: [
        "Vous disposez de 14 jours après réception d'un article physique pour vous rétracter sans motif, en nous prévenant par e-mail. Nous remboursons le montant payé, frais de port standard compris, dans les 14 jours suivant le retour de l'article.",
        "Musique numérique : en demandant le téléchargement, vous acceptez que la fourniture commence immédiatement et renoncez au droit de rétractation.",
      ] },
      { heading: "Garantie", body: ["Les articles physiques bénéficient de la garantie légale de conformité."] },
      { heading: "Réclamations et litiges", body: [
        "Livre de réclamations électronique portugais : www.livroreclamacoes.pt.",
        `En cas de litige : le centre d'arbitrage de la consommation de Lisbonne, ${RAL_NAME}. Plus d'informations sur www.consumidor.gov.pt.`,
      ] },
    ],
  },
  es: {
    privacy: [
      { heading: "Responsable", body: [`El responsable de tus datos es: ${SELLER.es}.`] },
      { heading: "Qué datos tratamos y para qué", body: [
        "Mensajes del formulario de contacto (nombre, correo, teléfono y mensaje), para responderte.",
        "Cuenta de cliente (nombre, correo, contraseña cifrada y los datos de perfil que elijas), para gestionar tus compras y comentarios.",
        "Pedidos (nombre, correo, teléfono, dirección de entrega y artículos), para cumplir la venta y las obligaciones fiscales.",
        "Comentarios, que solo son públicos tras ser aprobados.",
      ] },
      { heading: "Servicios externos", body: [
        "Pagos: Stripe. Los datos de la tarjeta van directamente a Stripe.",
        "Alojamiento: Netlify (sitio y archivos) y Neon (base de datos).",
        "Solo con tu consentimiento: Google Analytics, YouTube y Spotify. Puedes cambiar tu elección en «Preferencias de cookies», en el pie de página.",
      ] },
      { heading: "Cuánto tiempo guardamos", body: [`Contactos: 2 años. Pedidos: el plazo que exige la ley fiscal. Cuenta: hasta que la borres.`] },
      { heading: "Tus derechos", body: [
        "Puedes pedir acceso, rectificación, supresión, limitación o portabilidad de tus datos, y oponerte al tratamiento, por correo.",
        "Puedes reclamar ante la autoridad portuguesa de protección de datos (www.cnpd.pt).",
      ] },
    ],
    terms: [
      { heading: "Vendedor", body: [SELLER.es] },
      { heading: "Precios y pago", body: [
        "Los precios están en euros e incluyen IVA cuando corresponda. Los gastos de envío se muestran antes del pago.",
        "Aceptamos tarjeta, MB WAY y Multibanco a través de Stripe. Una referencia Multibanco no pagada a tiempo cancela el pedido.",
      ] },
      { heading: "Entrega", body: [`Artículos físicos: enviamos a los países indicados en el pago, normalmente en 3 a 7 días hábiles tras confirmarse el pago. Música digital: disponible en tu cuenta en cuanto se confirma el pago, con 5 descargas.`] },
      { heading: "Derecho de desistimiento", body: [
        "Tienes 14 días desde la recepción de un artículo físico para desistir sin dar motivos, avisándonos por correo. Devolvemos lo pagado, incluido el envío estándar, en 14 días desde que recibamos el artículo.",
        "Música digital: al pedir la descarga, aceptas que el suministro empieza de inmediato y pierdes el derecho de desistimiento.",
      ] },
      { heading: "Garantía", body: ["Los artículos físicos tienen la garantía legal de conformidad."] },
      { heading: "Reclamaciones y litigios", body: [
        "Libro de reclamaciones electrónico portugués: www.livroreclamacoes.pt.",
        `En caso de litigio: el centro de arbitraje de consumo de Lisboa, ${RAL_NAME}. Más información en www.consumidor.gov.pt.`,
      ] },
    ],
  },
  de: {
    privacy: [
      { heading: "Verantwortlicher", body: [`Verantwortlich für Ihre Daten ist: ${SELLER.de}.`] },
      { heading: "Welche Daten wir verarbeiten und warum", body: [
        "Nachrichten aus dem Kontaktformular (Name, E-Mail, Telefon, Nachricht), um zu antworten.",
        "Kundenkonto (Name, E-Mail, verschlüsseltes Passwort, gewählte Profildaten), für Käufe und Kommentare.",
        "Bestellungen (Name, E-Mail, Telefon, Lieferadresse, Artikel), zur Vertragserfüllung und für steuerliche Pflichten.",
        "Kommentare, die erst nach Freigabe öffentlich sind.",
      ] },
      { heading: "Externe Dienste", body: [
        "Zahlungen: Stripe. Kartendaten gehen direkt an Stripe.",
        "Hosting: Netlify (Website und Dateien) und Neon (Datenbank).",
        "Nur mit Ihrer Einwilligung: Google Analytics, YouTube und Spotify. Sie können Ihre Wahl unter „Cookie-Einstellungen“ in der Fußzeile ändern.",
      ] },
      { heading: "Speicherdauer", body: [`Kontakte: 2 Jahre. Bestellungen: gesetzliche Aufbewahrungsfrist. Konto: bis zur Löschung.`] },
      { heading: "Ihre Rechte", body: [
        "Sie können per E-Mail Auskunft, Berichtigung, Löschung, Einschränkung oder Übertragbarkeit verlangen und der Verarbeitung widersprechen.",
        "Sie können sich bei der portugiesischen Datenschutzbehörde beschweren (www.cnpd.pt).",
      ] },
    ],
    terms: [
      { heading: "Verkäufer", body: [SELLER.de] },
      { heading: "Preise und Zahlung", body: [
        "Preise in Euro, inklusive Mehrwertsteuer, soweit anwendbar. Versandkosten werden vor der Zahlung angezeigt.",
        "Wir akzeptieren Karte, MB WAY und Multibanco über Stripe. Eine nicht rechtzeitig bezahlte Multibanco-Referenz storniert die Bestellung.",
      ] },
      { heading: "Lieferung", body: [`Physische Artikel: Versand in die im Checkout genannten Länder, in der Regel innerhalb von 3 bis 7 Werktagen nach Zahlungsbestätigung. Digitale Musik: im Kundenkonto verfügbar, sobald die Zahlung bestätigt ist, mit 5 Downloads.`] },
      { heading: "Widerrufsrecht", body: [
        "Sie können innerhalb von 14 Tagen nach Erhalt eines physischen Artikels ohne Angabe von Gründen per E-Mail widerrufen. Wir erstatten den Betrag einschließlich Standardversand innerhalb von 14 Tagen nach Rückerhalt.",
        "Digitale Musik: Mit dem Download stimmen Sie zu, dass die Lieferung sofort beginnt, und verlieren das Widerrufsrecht.",
      ] },
      { heading: "Gewährleistung", body: ["Für physische Artikel gilt die gesetzliche Gewährleistung."] },
      { heading: "Beschwerden und Streitigkeiten", body: [
        "Portugiesisches elektronisches Beschwerdebuch: www.livroreclamacoes.pt.",
        `Bei Streitigkeiten: die Verbraucherschlichtungsstelle Lissabon, ${RAL_NAME}. Mehr unter www.consumidor.gov.pt.`,
      ] },
    ],
  },
};

/** Ainda há campos por preencher? Enquanto houver, as páginas avisam que são rascunho. */
export const legalHasBlanks = JSON.stringify(legalText).includes("[A PREENCHER");
