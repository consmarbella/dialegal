// llmEngine.ts — Motor de llamadas a OpenRouter (compat con OpenAI Chat Completions).
// Reemplaza la cadena anterior de Gemini. Un único modelo configurado por env.
// Un único reintento para errores transitorios. Timeout real mediante AbortController.
//
// Exporta la misma interfaz que el módulo anterior para mantener compatibilidad
// con server.ts y legalhelp-draft.ts sin romper consumidores existentes.

import { OpenRouterClient, chatWithSchema, type LLMResponse, type LLMMessage } from "./llm/openrouter.js";
import {
  OpenRouterAuthError,
  OpenRouterRateLimitError,
  OpenRouterUnavailableError,
  GeminiQuotaExhaustedError,
  GeminiUnavailableError,
} from "./llm/errors.js";
import { z } from "zod";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Instancia del cliente OpenRouter ────────────────────────────────────────

const client = new OpenRouterClient();

// ── generateWithFallback (compat con firma anterior) ────────────────────────

/**
 * generateWithFallback — ahora llama a OpenRouter con un único modelo.
 * Mantiene la firma anterior para no romper server.ts y legalhelp-draft.ts.
 *
 * opts.requireGrounding se ignora (OpenRouter no usa googleSearch de Gemini).
 * opts.skipLite se ignora (solo un modelo).
 */
export async function generateWithFallback(
  clients: any,
  payload: { contents: any; config?: any },
  opts?: {
    requireGrounding?: boolean;
    skipLite?: boolean;
  }
): Promise<any> {
  const clientList = Array.isArray(clients) ? clients : [clients];
  const ai = clientList[0] ?? client;

  // Extraer texto del payload (formato Google GenAI -> mensajes OpenRouter)
  const parts = payload.contents?.parts ?? [];
  let systemInstruction = payload.config?.systemInstruction ?? "";
  let userText = "";

  for (const part of parts) {
    if (part?.text) userText += part.text + "\n";
  }

  const messages: LLMMessage[] = [];
  if (systemInstruction) messages.push({ role: "system", content: systemInstruction });
  if (userText.trim()) messages.push({ role: "user", content: userText.trim() });

  const temperature = payload.config?.temperature ?? 0.2;
  const maxOutputTokens = payload.config?.maxOutputTokens ?? 4096;

  // Señal de timeout
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS || "45000");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await ai.chat(messages, {
      temperature,
      maxTokens: maxOutputTokens,
      responseFormat: { type: "text" },
    }, controller.signal as any);

    clearTimeout(timeoutId);

    // Devolver en formato compatible con la respuesta anterior de Gemini
    return {
      text: response.text,
      candidates: [
        {
          content: { parts: [{ text: response.text }] },
          finishReason: response.finishReason,
        },
      ],
      usage: {
        promptTokens: response.inputTokens,
        completionTokens: response.outputTokens,
        totalTokens: (response.inputTokens ?? 0) + (response.outputTokens ?? 0),
        reasoningTokens: response.reasoningTokens,
      },
      metadata: {
        model: response.model,
        provider: response.provider,
        costUsd: response.costUsd,
        latencyMs: response.latencyMs,
        reasoningTokens: response.reasoningTokens,
      },
    };
  } catch (err: any) {
    clearTimeout(timeoutId);

    // Traducir errores de OpenRouter a errores compatibles
    if (err instanceof GeminiQuotaExhaustedError || err instanceof OpenRouterRateLimitError) {
      throw new GeminiQuotaExhaustedError((err as any).message, (err as any).retryAfterSeconds ?? 3600);
    }
    if (err instanceof GeminiUnavailableError || err instanceof OpenRouterUnavailableError) {
      throw new GeminiUnavailableError((err as any).message, (err as any).retryAfterSeconds ?? 1800);
    }
    if (err instanceof OpenRouterAuthError) {
      // Error de autenticación: no reintentar, propagar como 400
      const e: any = new Error((err as any).message);
      e.status = 401;
      e.code = 401;
      throw e;
    }
    throw err;
  }
}

// ── getGeminiClients (compat) ───────────────────────────────────────────────

export function getGeminiClients(): OpenRouterClient[] {
  return [client];
}

// ── generateWithSchema (nuevo: salida estructurada con Zod) ─────────────────

export async function generateWithSchema<T extends z.ZodTypeAny>(
  schema: T,
  messages: LLMMessage[],
  opts?: {
    temperature?: number;
    maxTokens?: number;
    reasoningEffort?: "low" | "medium" | "high";
    signal?: AbortSignal;
  }
): Promise<{ data: z.infer<T>; raw: LLMResponse }> {
  return chatWithSchema(client, messages, schema, opts);
}

// ── Exportar tipos y errores para uso externo ───────────────────────────────

export type { LLMResponse, LLMMessage };
export {
  OpenRouterClient,
  OpenRouterAuthError,
  OpenRouterRateLimitError,
  OpenRouterUnavailableError,
  GeminiQuotaExhaustedError,
  GeminiUnavailableError,
};
