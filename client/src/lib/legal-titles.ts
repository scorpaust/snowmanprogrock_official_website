import type { Language } from "./routes";

export const legalTitles: Record<Language, { privacy: string; terms: string; draft: string; updated: string }> = {
  pt: { privacy: "Política de privacidade", terms: "Condições de venda", draft: "Rascunho por aprovar. Há campos por preencher.", updated: "Última atualização" },
  en: { privacy: "Privacy policy", terms: "Terms of sale", draft: "Draft pending approval. Some fields are still to be filled in.", updated: "Last updated" },
  fr: { privacy: "Politique de confidentialité", terms: "Conditions de vente", draft: "Brouillon en attente d'approbation. Certains champs restent à compléter.", updated: "Dernière mise à jour" },
  es: { privacy: "Política de privacidad", terms: "Condiciones de venta", draft: "Borrador pendiente de aprobación. Hay campos por completar.", updated: "Última actualización" },
  de: { privacy: "Datenschutzerklärung", terms: "Verkaufsbedingungen", draft: "Entwurf, noch nicht freigegeben. Einige Felder sind noch auszufüllen.", updated: "Zuletzt aktualisiert" },
};
