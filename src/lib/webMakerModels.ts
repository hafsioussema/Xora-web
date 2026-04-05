/** Doit rester aligné avec ALLOWED_WEBMAKER_CODEGEN_MODEL_IDS côté API (gemini.service). */
export const WEBMAKER_CODEGEN_MODELS: { id: string; label: string }[] = [
  { id: 'gemini-2.5-flash', label: '2.5 Flash — équilibre prix / qualité' },
  { id: 'gemini-2.5-flash-lite', label: '2.5 Flash-Lite — rapide, économique' },
  { id: 'gemini-2.5-pro', label: '2.5 Pro — meilleure qualité code & UI' },
  { id: 'gemini-3-flash-preview', label: '3 Flash (preview)' },
  { id: 'gemini-3.1-pro-preview', label: '3.1 Pro (preview) — expérimental' },
];

export const DEFAULT_WEBMAKER_CODEGEN_MODEL_ID =
  (typeof process !== 'undefined' &&
    process.env.NEXT_PUBLIC_WEBMAKER_CODEGEN_MODEL &&
    WEBMAKER_CODEGEN_MODELS.some((m) => m.id === process.env.NEXT_PUBLIC_WEBMAKER_CODEGEN_MODEL) &&
    process.env.NEXT_PUBLIC_WEBMAKER_CODEGEN_MODEL) ||
  'gemini-2.5-flash';
