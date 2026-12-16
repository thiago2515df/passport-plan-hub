import { proposalPublicOrigin } from "./proposal-environment";

// Public, versioned artwork shared by modern and legacy proposal links.
export const PROPOSAL_PREVIEW_IMAGE = `${proposalPublicOrigin()}/proposal-preview-v1.jpg`;
export const proposalPreviewMeta = [
  { property: "og:image", content: PROPOSAL_PREVIEW_IMAGE },
  { property: "og:image:type", content: "image/jpeg" },
  { property: "og:image:width", content: "1376" },
  { property: "og:image:height", content: "768" },
  { property: "og:image:alt", content: "Excursão Brasília — Proposta exclusiva para você. Sua próxima viagem começa aqui." },
  { name: "twitter:image", content: PROPOSAL_PREVIEW_IMAGE },
  { name: "twitter:image:alt", content: "Excursão Brasília — Proposta exclusiva para você." },
];