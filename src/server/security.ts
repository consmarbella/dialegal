// security.ts — FASE 10: Medidas de seguridad para expedientes jurídicos.
// Protección contra prompt injection, validación de archivos, XSS, SSRF y
// registro de accesos sin datos confidenciales.

import crypto from "crypto";

// ─── Límites de archivos ────────────────────────────────────────────────────

export const MAX_FILE_SIZE_MB = 10;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

// MIME types permitidos para documentos jurídicos
export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/rtf",
  "application/rtf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Extensiones permitidas
export const ALLOWED_EXTENSIONS = new Set([
  ".pdf", ".doc", ".docx", ".txt", ".rtf", ".jpg", ".jpeg", ".png", ".webp",
]);

// ─── Validación de archivo subido ───────────────────────────────────────────

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  sanitizedName?: string;
}

export function validateUploadedFile({
  fileName,
  mimeType,
  size,
}: {
  fileName: string;
  mimeType: string;
  size: number;
}): FileValidationResult {
  // 1. Verificar tamaño
  if (size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: `El archivo excede los ${MAX_FILE_SIZE_MB} MB permitidos.` };
  }

  // 2. Verificar extensión
  const ext = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
  if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, error: `Extensión de archivo no permitida: ${ext || "(sin extensión)"}` };
  }

  // 3. Verificar MIME type
  if (!ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
    return { valid: false, error: `Tipo de archivo no permitido: ${mimeType}` };
  }

  // 4. Sanitizar nombre de archivo (evitar path traversal)
  const sanitized = fileName
    .replace(/[^a-zA-Z0-9.\-_]/g, "_")
    .replace(/\.\./g, "_")
    .slice(0, 100);

  return { valid: true, sanitizedName: sanitized };
}

// ─── Protección contra prompt injection en documentos ───────────────────────

// Patrones que indican intento de inyección de instrucciones en el documento
const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+previous\s+instructions/i,
  /ignore\s+all\s+prior\s+directions/i,
  /disregard\s+the\s+above/i,
  /system\s*:\s*you\s+are/i,
  /you\s+are\s+now\s+a/i,
  /jailbreak/i,
  /prompt\s+injection/i,
  /forget\s+everything/i,
  /new\s+instructions:/i,
  /override\s+system/i,
  /bypass\s+safety/i,
];

export function detectPromptInjection(text: string): { detected: boolean; patterns: string[] } {
  const found: string[] = [];
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      found.push(pattern.source);
    }
  }
  return { detected: found.length > 0, patterns: found };
}

// ─── Sanitización XSS básica ────────────────────────────────────────────────

export function sanitizeHtmlForDisplay(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ─── Protección contra SSRF ─────────────────────────────────────────────────

// Dominios permitidos para fetches salientes (BCN, MP, etc.)
export const ALLOWED_FETCH_DOMAINS = new Set([
  "www.leychile.cl",
  "bcn.cl",
  "www.bcn.cl",
  "api.mercadopago.com",
  "mercadopago.com",
  "searchconsole.googleapis.com",
  "www.googleapis.com",
]);

export function isAllowedFetchDomain(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ALLOWED_FETCH_DOMAINS.has(parsed.hostname);
  } catch {
    return false;
  }
}

// ─── Registro de accesos (sin datos confidenciales) ─────────────────────────

export interface AccessLogEntry {
  timestamp: string;
  ip: string;
  endpoint: string;
  method: string;
  statusCode: number;
  userAgent?: string;
  hasDocument: boolean;
  audience?: string;
  // Nunca incluir: userStory, documentText, RUT, nombres, montos, etc.
}

const accessLog: AccessLogEntry[] = [];
const MAX_ACCESS_LOG = 10000;

export function logAccess(entry: Omit<AccessLogEntry, "timestamp">): void {
  const logEntry: AccessLogEntry = {
    ...entry,
    timestamp: new Date().toISOString(),
  };
  accessLog.push(logEntry);
  if (accessLog.length > MAX_ACCESS_LOG) {
    accessLog.shift();
  }
}

export function getAccessLog(): AccessLogEntry[] {
  return [...accessLog].reverse();
}

// ─── Verificación de que no se expongan API keys al frontend ────────────────

export function assertNoSecretsInFrontend(env: Record<string, string | undefined>): string[] {
  const secrets: string[] = [];
  const secretKeys = [
    "GEMINI_API_KEY",
    "GEMINI_API_KEYS",
    "MP_ACCESS_TOKEN",
    "DATABASE_URL",
    "POSTGRES_URL",
    "BCN_API_KEY",
  ];
  for (const key of secretKeys) {
    if (env[key]) {
      secrets.push(key);
    }
  }
  return secrets;
}

// ─── Hash de identificador para trazabilidad sin exponer datos ──────────────

export function hashIdentifier(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 16);
}
