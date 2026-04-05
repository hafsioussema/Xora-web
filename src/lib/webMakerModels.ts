/** Must stay aligned with ALLOWED_WEBMAKER_CODEGEN_MODEL_IDS on the API (gemini.service). */
export const WEBMAKER_CODEGEN_MODELS: { id: string; label: string }[] = [
  { id: 'gemini-2.5-flash', label: '2.5 Flash — balanced cost / quality' },
  { id: 'gemini-2.5-flash-lite', label: '2.5 Flash-Lite — fast, economical' },
  { id: 'gemini-2.5-pro', label: '2.5 Pro — best code & UI quality' },
  { id: 'gemini-3-flash-preview', label: '3 Flash (preview)' },
  { id: 'gemini-3.1-pro-preview', label: '3.1 Pro (preview) — experimental' },
];

export const DEFAULT_WEBMAKER_CODEGEN_MODEL_ID =
  (typeof process !== 'undefined' &&
    process.env.NEXT_PUBLIC_WEBMAKER_CODEGEN_MODEL &&
    WEBMAKER_CODEGEN_MODELS.some((m) => m.id === process.env.NEXT_PUBLIC_WEBMAKER_CODEGEN_MODEL) &&
    process.env.NEXT_PUBLIC_WEBMAKER_CODEGEN_MODEL) ||
  'gemini-2.5-flash';
