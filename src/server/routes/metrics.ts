// metrics.ts — Endpoint de observabilidad para el motor jurídico.
// Expone métricas de uso, latencia, costos y calidad del pipeline.
// Endpoint: GET /api/metrics (solo para uso interno/admin)

import { Request, Response } from "express";

// Almacenamiento en memoria de métricas (en producción usar Redis/Postgres)
let metricas: Array<{
  timestamp: string;
  endpoint: string;
  endpoint_tipo: "analyze" | "premium" | "draft";
  totalMs: number;
  extraccionMs: number;
  recuperacionMs: number;
  subsuncionMs: number;
  generacionMs: number;
  validacionMs: number;
  nivelIncertidumbre: string;
  citasValidadas: number;
  citasTotales: number;
  costoUsd: number | null;
  tokensEntrada: number | null;
  tokensSalida: number | null;
}> = [];

const MAX_METRICAS = 10000;

export function registrarMetrica(metrica: Omit<typeof metricas[number], "timestamp">): void {
  const entrada = {
    ...metrica,
    timestamp: new Date().toISOString(),
  };
  metricas.push(entrada);
  if (metricas.length > MAX_METRICAS) {
    metricas.shift();
  }
}

export function obtenerMetricas(): {
  totalConsultas: number;
  latenciaPromedioMs: number;
  latenciaP95Ms: number;
  costoTotalUsd: number;
  nivelIncertidumbrePromedio: string;
  citasValidadasPorcentaje: number;
  porEndpoint: Record<string, { count: number; avgMs: number }>;
} {
  const total = metricas.length;
  if (total === 0) {
    return {
      totalConsultas: 0,
      latenciaPromedioMs: 0,
      latenciaP95Ms: 0,
      costoTotalUsd: 0,
      nivelIncertidumbrePromedio: "sin datos",
      citasValidadasPorcentaje: 0,
      porEndpoint: {},
    };
  }

  const latencias = metricas.map((m) => m.totalMs).sort((a, b) => a - b);
  const latenciaPromedio = latencias.reduce((a, b) => a + b, 0) / total;
  const latenciaP95 = latencias[Math.floor(total * 0.95)] ?? 0;

  const costoTotal = metricas.reduce((a, b) => a + (b.costoUsd ?? 0), 0);

  const niveles: Record<string, number> = {};
  let citasValidadas = 0;
  let citasTotales = 0;
  const porEndpoint: Record<string, { count: number; totalMs: number }> = {};

  for (const m of metricas) {
    niveles[m.nivelIncertidumbre] = (niveles[m.nivelIncertidumbre] ?? 0) + 1;
    citasValidadas += m.citasValidadas;
    citasTotales += m.citasTotales;

    if (!porEndpoint[m.endpoint]) {
      porEndpoint[m.endpoint] = { count: 0, totalMs: 0 };
    }
    porEndpoint[m.endpoint].count++;
    porEndpoint[m.endpoint].totalMs += m.totalMs;
  }

  const nivelMasComun = Object.entries(niveles).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "sin datos";

  const porEndpointFinal: Record<string, { count: number; avgMs: number }> = {};
  for (const [k, v] of Object.entries(porEndpoint)) {
    porEndpointFinal[k] = { count: v.count, avgMs: v.totalMs / v.count };
  }

  return {
    totalConsultas: total,
    latenciaPromedioMs: Math.round(latenciaPromedio),
    latenciaP95Ms: Math.round(latenciaP95),
    costoTotalUsd: Math.round(costoTotal * 100) / 100,
    nivelIncertidumbrePromedio: nivelMasComun,
    citasValidadasPorcentaje: citasTotales > 0 ? Math.round((citasValidadas / citasTotales) * 100) : 0,
    porEndpoint: porEndpointFinal,
  };
}

// Endpoint handler
export function metricsHandler(req: Request, res: Response): void {
  const metrica = obtenerMetricas();
  res.json({
    timestamp: new Date().toISOString(),
    ...metrica,
  });
}

// Middleware para registrar métrica de una solicitud
export function registrarMetricaAnalisis(metrica: Omit<typeof metricas[number], "timestamp">): void {
  registrarMetrica(metrica);
}
