// openrouter.ts — Cliente LLM para OpenRouter (API compatible OpenAI).
// Fuente única de verdad para llamadas al modelo generativo.
// No usa @google/genai. No usa generateWithFallback de Gemini.
// Un único modelo: LLM_MODEL (env). Un único reintento para errores transitorios.
// Timeout real mediante AbortController. Presupuesto temporal global por solicitud.

import { z } from "zod";

const OPENROUTER_BASE_URL = process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const LLM_MODEL = process.env.LLM_MODEL || "google/gemini-3.8-flash";
const LLM_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS || "45000");
const LLM_MAX_RETRIES = Number(process.env.LLM_MAX_RETRIES || "1");

if (!OPENROUTER_API_KEY) {
  console.warn("[openrouter] OPENROUTER_API_KEY no configurada. Las llamadas a LLM fallarán.");
}

// ── Tipos ───────────────────────────────────────────────────────────────────

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string | Array<{type: "text"; text: string} | {type: "image_url"; image_url: {url: string}} | {type: "file"; file: {filename: string; file_data: string}}>;
}

export interface LLMResponse {
  text: string;
  model: string;
  provider: string;
  inputTokens: number | null;
  outputTokens: number | null;
  reasoningTokens: number | null;
  costUsd: number | null;
  latencyMs: number;
  finishReason: string | null;
  raw: any;
}

// ── Errores ─────────────────────────────────────────────────────────────────

export class OpenRouterError extends Error {
  status: number | null;
  retryable: boolean;
  constructor(message: string, status: number | null = null, retryable = false) {
    super(message);
    this.name = "OpenRouterError";
    this.status = status;
    this.retryable = retryable;
  }
}

export class OpenRouterAuthError extends OpenRouterError {
  constructor(message = "Error de autenticación con OpenRouter") {
    super(message, 401, false);
    this.name = "OpenRouterAuthError";
  }
}

export class OpenRouterRateLimitError extends OpenRouterError {
  retryAfterSeconds: number;
  constructor(message = "Límite de velocidad excedido en OpenRouter", retryAfterSeconds = 60) {
    super(message, 429, true);
    this.name = "OpenRouterRateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class OpenRouterUnavailableError extends OpenRouterError {
  constructor(message = "OpenRouter temporalmente no disponible") {
    super(message, 503, true);
    this.name = "OpenRouterUnavailableError";
  }
}

function isRetryableStatus(status: number): boolean {
  return [429, 500, 502, 503, 504].includes(status);
}

function isClientError(status: number): boolean {
  return status >= 400 && status < 500 && status !== 429;
}

// ── Cliente ─────────────────────────────────────────────────────────────────

export class OpenRouterClient {
  private baseUrl: string;
  private apiKey: string;
  private model: string;
  private timeoutMs: number;
  private maxRetries: number;

  constructor(opts?: { baseUrl?: string; apiKey?: string; model?: string; timeoutMs?: number; maxRetries?: number }) {
    this.baseUrl = opts?.baseUrl ?? OPENROUTER_BASE_URL;
    this.apiKey = (opts?.apiKey ?? OPENROUTER_API_KEY).trim().replace(/^["']|["']$/g, "").trim();
    this.model = opts?.model ?? LLM_MODEL;
    this.timeoutMs = opts?.timeoutMs ?? LLM_TIMEOUT_MS;
    this.maxRetries = opts?.maxRetries ?? LLM_MAX_RETRIES;
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://legalhelp.cl",
      "X-Title": "LegalHelp.cl",
    };
  }

  private buildUrl(): string {
    return `${this.baseUrl}/chat/completions`;
  }

  async chat(
    messages: LLMMessage[],
    opts?: {
      temperature?: number;
      maxTokens?: number;
      responseFormat?: { type: "json_object" | "text" };
      reasoningEffort?: "low" | "medium" | "high";
    },
    signal?: AbortSignal
  ): Promise<LLMResponse> {
    const t0 = Date.now();
    let lastErr: any = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const combinedSignal = signal
        ? new AbortController()
        : controller;
      if (signal) {
        // Vincular señal externa al controlador interno
        const external = signal;
        const internal = controller;
        const unlink = () => {
          internal.abort();
        };
        external.addEventListener("abort", unlink, { once: true });
        // Señal combinada: si cualquiera aborta, abortar ambos
        const ac = new AbortController();
        external.addEventListener("abort", () => ac.abort(), { once: true });
        internal.signal.addEventListener("abort", () => ac.abort(), { once: true });
        signal = ac.signal as any;
      } else {
        signal = controller.signal;
      }

      const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const body: any = {
          model: this.model,
          messages,
          temperature: opts?.temperature ?? 0.2,
          max_tokens: opts?.maxTokens ?? 4096,
          stream: false,
        };

        if (opts?.responseFormat) {
          body.response_format = opts.responseFormat;
        }

        // Esfuerzo de razonamiento solo si el modelo lo soporta (no pasar si no es necesario)
        if (opts?.reasoningEffort) {
          body.reasoning_effort = opts.reasoningEffort;
        }

        const res = await fetch(this.buildUrl(), {
          method: "POST",
          headers: this.headers(),
          body: JSON.stringify(body),
          signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
          const errBody = await res.text().catch(() => "");
          const status = res.status;

          if (status === 401) throw new OpenRouterAuthError(`Credenciales inválidas para OpenRouter: ${errBody.slice(0, 200)}`);
          if (status === 429) {
            const retryAfter = res.headers.get("retry-after");
            throw new OpenRouterRateLimitError(`Límite de velocidad OpenRouter: ${errBody.slice(0, 200)}`, retryAfter ? Number(retryAfter) : 60);
          }
          if (isClientError(status)) throw new OpenRouterError(`Error de solicitud OpenRouter ${status}: ${errBody.slice(0, 200)}`, status, false);
          if (isRetryableStatus(status)) {
            lastErr = new OpenRouterUnavailableError(`OpenRouter ${status}: ${errBody.slice(0, 200)}`);
            if (attempt < this.maxRetries) {
              await this.sleep(1000 * (attempt + 1));
              continue;
            }
            throw lastErr;
          }
          throw new OpenRouterError(`Error OpenRouter ${status}: ${errBody.slice(0, 200)}`, status, false);
        }

        const data = await res.json();
        const latencyMs = Date.now() - t0;

        const choice = data.choices?.[0];
        const text = choice?.message?.content ?? "";
        const finishReason = choice?.finish_reason ?? null;
        const usage = data.usage ?? {};

        return {
          text,
          model: data.model ?? this.model,
          provider: "openrouter",
          inputTokens: usage.prompt_tokens ?? null,
          outputTokens: usage.completion_tokens ?? null,
          reasoningTokens: usage.reasoning_tokens ?? null,
          costUsd: null, // OpenRouter no siempre devuelve costo; se puede calcular si se conoce el precio
          latencyMs,
          finishReason,
          raw: data,
        };
      } catch (err: any) {
        clearTimeout(timeoutId);
        if (err instanceof OpenRouterError && !err.retryable) throw err;
        if (err.name === "AbortError" || err.message?.includes("aborted")) {
          throw new OpenRouterError("Tiempo de espera agotado en solicitud a OpenRouter", null, false);
        }
        lastErr = err;
        if (attempt < this.maxRetries && isRetryableStatus(err?.status)) {
          await this.sleep(1000 * (attempt + 1));
          continue;
        }
        throw err;
      }
    }

    throw lastErr ?? new OpenRouterError("OpenRouter falló sin error específico", null, false);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}

// ── Instancia singleton ─────────────────────────────────────────────────────

let _client: OpenRouterClient | null = null;

export function getOpenRouterClient(opts?: ConstructorParameters<typeof OpenRouterClient>[0]): OpenRouterClient {
  if (!_client) _client = new OpenRouterClient(opts);
  return _client;
}

// ── Helper de llamada con esquema Zod (structured output) ───────────────────

export async function chatWithSchema<T extends z.ZodTypeAny>(
  client: OpenRouterClient,
  messages: LLMMessage[],
  schema: T,
  opts?: {
    temperature?: number;
    maxTokens?: number;
    reasoningEffort?: "low" | "medium" | "high";
    signal?: AbortSignal;
  }
): Promise<{ data: z.infer<T>; raw: LLMResponse }> {
  // Obtener JSON Schema del esquema Zod (v3/v4 compatible)
  let jsonSchema: any;
  if (typeof (z as any).toJSONSchema === "function") {
    jsonSchema = (z as any).toJSONSchema(schema);
  } else if (typeof (schema as any).toJSON === "function") {
    jsonSchema = (schema as any).toJSON();
  } else if ((schema as any)._def) {
    jsonSchema = (schema as any)._def;
  } else {
    jsonSchema = schema;
  }
  const response = await client.chat(
    [
      { role: "system", content: "Debes responder ÚNICAMENTE con un objeto JSON válido que cumpla el esquema proporcionado. No incluyas texto adicional fuera del JSON. Esquema: " + JSON.stringify(jsonSchema) },
      ...messages,
    ],
    {
      temperature: opts?.temperature ?? 0.1,
      maxTokens: opts?.maxTokens ?? 4096,
      responseFormat: { type: "json_object" },
      reasoningEffort: opts?.reasoningEffort,
    },
    opts?.signal
  );

  let parsed: any;
  try {
    parsed = JSON.parse(response.text);
  } catch {
    // Intentar extraer JSON de bloques markdown
    const match = response.text.match(/```json\n([\s\S]*?)\n```/) || response.text.match(/```\n([\s\S]*?)\n```/);
    if (match) {
      parsed = JSON.parse(match[1]);
    } else {
      throw new OpenRouterError(`No se pudo parsear respuesta JSON del modelo: ${response.text.slice(0, 500)}`, null, false);
    }
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new OpenRouterError(`Respuesta del modelo no cumple el esquema: ${JSON.stringify(result.error.flatten().fieldErrors)}`, null, false);
  }

  return { data: result.data, raw: response };
}
