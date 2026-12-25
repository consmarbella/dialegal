// errors.ts — Errores tipados del motor LLM (OpenRouter).
// Re-exporta desde openrouter.ts para mantener compatibilidad con imports existentes.

export {
  OpenRouterError,
  OpenRouterAuthError,
  OpenRouterRateLimitError,
  OpenRouterUnavailableError,
  type LLMResponse,
  type LLMMessage,
} from "./openrouter.js";

// Alias para compatibilidad con código existente que esperaba errores de Gemini
export class GeminiQuotaExhaustedError extends Error {
  retryAfterSeconds: number;
  constructor(message = "Cuota de IA agotada en todos los modelos", retryAfterSeconds = 3600) {
    super(message);
    this.name = "GeminiQuotaExhaustedError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class GeminiUnavailableError extends Error {
  retryAfterSeconds: number;
  constructor(message = "Servicio de IA temporalmente no disponible", retryAfterSeconds = 1800) {
    super(message);
    this.name = "GeminiUnavailableError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
