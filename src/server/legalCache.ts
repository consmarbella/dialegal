// legalCache.ts — FASE 6: Sistema de caché de 3 niveles para fuentes jurídicas,
// prompts y consultas generales. Sin dependencias externas (solo memoria de
// proceso). Para producción multi-instancia, migrar a Redis/Upstash.

import crypto from "crypto";

// ─── Tipos ──────────────────────────────────────────────────────────────────

export interface CacheEntry<T> {
  data: T;
  expires: number;
  hits: number;
  source: "nivel1" | "nivel2" | "nivel3";
}

export interface CacheStats {
  nivel1Hits: number;
  nivel1Misses: number;
  nivel2Hits: number;
  nivel2Misses: number;
  nivel3Hits: number;
  nivel3Misses: number;
  totalEntries: number;
  memoryEstimatedKB: number;
}

// ─── Nivel 1: Fuentes jurídicas (legislación, jurisprudencia, protocolos) ────
// TTL largo (24-72h), invalidar cuando cambie la fuente (hash de contenido).

const CACHE_NIVEL1_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const nivel1 = new Map<string, CacheEntry<any>>();

export function cacheNivel1Get<T>(key: string): T | null {
  const entry = nivel1.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    nivel1.delete(key);
    return null;
  }
  entry.hits++;
  return entry.data as T;
}

export function cacheNivel1Set<T>(key: string, data: T, ttlMs = CACHE_NIVEL1_TTL_MS): void {
  nivel1.set(key, { data, expires: Date.now() + ttlMs, hits: 0, source: "nivel1" });
  // Limpieza si crece demasiado
  if (nivel1.size > 500) {
    const now = Date.now();
    for (const [k, v] of nivel1.entries()) {
      if (v.expires < now) nivel1.delete(k);
    }
    if (nivel1.size > 500) {
      const first = nivel1.keys().next().value;
      if (first) nivel1.delete(first);
    }
  }
}

// ─── Nivel 2: Prompt caching (instrucciones sistema, metodología, esquemas) ───
// TTL medio (6h), clave estable por prefijo + hash de contenido estático.

const CACHE_NIVEL2_TTL_MS = 6 * 60 * 60 * 1000; // 6h
const nivel2 = new Map<string, CacheEntry<any>>();

export function cacheNivel2Get<T>(key: string): T | null {
  const entry = nivel2.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    nivel2.delete(key);
    return null;
  }
  entry.hits++;
  return entry.data as T;
}

export function cacheNivel2Set<T>(key: string, data: T, ttlMs = CACHE_NIVEL2_TTL_MS): void {
  nivel2.set(key, { data, expires: Date.now() + ttlMs, hits: 0, source: "nivel2" });
  if (nivel2.size > 300) {
    const now = Date.now();
    for (const [k, v] of nivel2.entries()) {
      if (v.expires < now) nivel2.delete(k);
    }
    if (nivel2.size > 300) {
      const first = nivel2.keys().next().value;
      if (first) nivel2.delete(first);
    }
  }
}

// ─── Nivel 3: Consultas generales verificadas (no compartir datos confidenciales) ───
// TTL corto (1h), solo respuestas generales sin datos personales de usuarios.

const CACHE_NIVEL3_TTL_MS = 60 * 60 * 1000; // 1h
const nivel3 = new Map<string, CacheEntry<any>>();

export function cacheNivel3Get<T>(key: string): T | null {
  const entry = nivel3.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    nivel3.delete(key);
    return null;
  }
  entry.hits++;
  return entry.data as T;
}

export function cacheNivel3Set<T>(key: string, data: T, ttlMs = CACHE_NIVEL3_TTL_MS): void {
  nivel3.set(key, { data, expires: Date.now() + ttlMs, hits: 0, source: "nivel3" });
  if (nivel3.size > 200) {
    const now = Date.now();
    for (const [k, v] of nivel3.entries()) {
      if (v.expires < now) nivel3.delete(k);
    }
    if (nivel3.size > 200) {
      const first = nivel3.keys().next().value;
      if (first) nivel3.delete(first);
    }
  }
}

// ─── Utilidades ─────────────────────────────────────────────────────────────

export function cacheKey(...parts: string[]): string {
  return crypto.createHash("sha256").update(parts.join("||")).digest("hex").slice(0, 32);
}

export function clearAllCaches(): void {
  nivel1.clear();
  nivel2.clear();
  nivel3.clear();
}

export function getCacheStats(): CacheStats {
  let n1Hits = 0;
  let n2Hits = 0;
  let n3Hits = 0;

  for (const e of nivel1.values()) n1Hits += e.hits;
  for (const e of nivel2.values()) n2Hits += e.hits;
  for (const e of nivel3.values()) n3Hits += e.hits;

  const totalEntries = nivel1.size + nivel2.size + nivel3.size;
  // Estimación de memoria: cada entrada ~ clave + datos serializados
  let estimatedKB = 0;
  for (const [k, v] of [...nivel1.entries(), ...nivel2.entries(), ...nivel3.entries()]) {
    estimatedKB += (k.length + JSON.stringify(v.data).length) / 1024;
  }

  return {
    nivel1Hits: n1Hits,
    nivel1Misses: Math.max(0, nivel1.size - n1Hits),
    nivel2Hits: n2Hits,
    nivel2Misses: Math.max(0, nivel2.size - n2Hits),
    nivel3Hits: n3Hits,
    nivel3Misses: Math.max(0, nivel3.size - n3Hits),
    totalEntries,
    memoryEstimatedKB: Math.round(estimatedKB),
  };
}

// ─── Helper: cached fetch con fallback ──────────────────────────────────────

export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  nivel: "nivel1" | "nivel2" | "nivel3" = "nivel1",
  ttlMs?: number,
): Promise<T> {
  const get = nivel === "nivel1" ? cacheNivel1Get : nivel === "nivel2" ? cacheNivel2Get : cacheNivel3Get;
  const set = nivel === "nivel1" ? cacheNivel1Set : nivel === "nivel2" ? cacheNivel2Set : cacheNivel3Set;

  const cached = get<T>(key);
  if (cached !== null) return cached;

  const data = await fetcher();
  set(key, data, ttlMs);
  return data;
}
