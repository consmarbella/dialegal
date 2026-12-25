// pipeline.ts — Pipeline jurídico común y reutilizable para todos los endpoints.
//
// Flujo obligatorio:
//   Relato y documentos del usuario
//     → Extracción estructurada de hechos (LLM estructurado)
//     → Identificación de problemas jurídicos
//     → Recuperación híbrida de legislación (BM25 + semántico + exacto)
//     → Recuperación de jurisprudencia
//     → Reranking por pertinencia (RRF)
//     → Subsunción jurídica
//     → Generación fundamentada (LLM con contexto verificado)
//     → Validación normativa y procesal (citas contra BCN)
//     → Respuesta final con nivel de incertidumbre
//
// Cada etapa es independiente y puede ser monitoreada por observabilidad.

import { extraerHechosEstructurados, type CasoEstructurado } from "./extract/extractFacts.js";
import { recuperarHibrido, type FragmentoRecuperado } from "./retrieve/hybridRetrieval.js";
import { subsunccionJuridica, type Subsuncion } from "./validate/subsumption.js";
import { buscarNorma, type NormaAlmacenada } from "../../../bcnLeyChile.js";
import { generateWithSchema, type LLMMessage } from "../llmEngine.js";
import { InformeJuridicoSchema } from "../llm/schemas.js";
import { z } from "zod";

type InformeJuridico = z.infer<typeof InformeJuridicoSchema>;
import { query } from "../database/supabase.js";

export interface PipelineEntrada {
  relato: string;
  documentos?: string[];
  materiaDeclarada?: string | null;
  notificationDate?: string | null;
  audiencia: "persona" | "abogado";
}

export interface PipelineSalida {
  casoEstructurado: CasoEstructurado;
  fragmentosRecuperados: FragmentoRecuperado[];
  subsunciones: Subsuncion[];
  informe: InformeJuridico | null;
  citasValidadas: Array<{
    identificador: string;
    textoCitado: string;
    fuenteId: string;
    esFiel: boolean;
    esAplicable: boolean;
    motivoNoAplicable?: string;
  }>;
  nivelIncertidumbre: "bajo" | "medio" | "alto" | "critico";
  fuentesOficiales: Array<{
    identificador: string;
    nombre: string;
    url: string;
    vigente: boolean;
  }>;
  metricas: {
    extraccionMs: number;
    recuperacionMs: number;
    subsuncionMs: number;
    generacionMs: number;
    validacionMs: number;
    totalMs: number;
  };
}

// ── Pipeline principal ──────────────────────────────────────────────────────

export async function ejecutarPipelineJuridico(
  entrada: PipelineEntrada
): Promise<PipelineSalida> {
  const t0 = Date.now();

  // ── 1. Extracción estructurada de hechos ──
  const tExtraccion = Date.now();
  const caso = await extraerHechosEstructurados(
    entrada.relato,
    entrada.documentos ?? [],
    { temperature: 0.1 }
  );
  const tExtraccionFin = Date.now();

  // ── 2. Recuperación híbrida de legislación ──
  const tRecuperacion = Date.now();
  const consultasNormativa = caso.consultasNormativa.map((c) => c.identificador);
  const consultasJurisprudencial = caso.consultasJurisprudencial;

  // Combinar consultas para búsqueda híbrida
  const todasLasConsultas = [
    entrada.relato,
    ...consultasNormativa,
    ...consultasJurisprudencial,
  ];

  // Recuperar fragmentos para cada consulta y fusionar
  const fragmentosMap = new Map<string, FragmentoRecuperado>();
  for (const consulta of (process.env.DATABASE_URL || process.env.POSTGRES_URL ? todasLasConsultas.slice(0, 5) : [])) { // limitar a 5 consultas para no saturar
    try {
      const fragmentos = await recuperarHibrido({
        consulta,
        materia: caso.materiaPrincipal as any,
        limiteTotal: 10,
        usarBM25: true,
        usarSemantico: true,
        usarExacto: true,
        usarJurisprudencia: true,
        soloVigentes: true,
      });
      for (const f of fragmentos) {
        if (!fragmentosMap.has(f.id)) {
          fragmentosMap.set(f.id, f);
        }
      }
    } catch (e) {
      console.warn("[pipeline] Error en recuperación híbrida:", e);
    }
  }

  const fragmentosRecuperados = Array.from(fragmentosMap.values())
    .sort((a, b) => b.puntajePertinencia - a.puntajePertinencia)
    .slice(0, 20);
  const tRecuperacionFin = Date.now();

  // ── 3. Subsunción jurídica para cada pretensión ──
  const tSubsuncion = Date.now();
  const subsunciones: Subsuncion[] = [];
  const hechosParaSubsumir = caso.hechos.map((h) => ({
    descripcion: h.descripcion,
    tipo: h.tipo as "acreditado" | "alegado" | "controvertido" | "desconocido",
    fragmentoOriginal: h.fragmentoOriginal,
  }));

  for (const p of (fragmentosRecuperados.length ? caso.pretensiones.slice(0, 5) : [])) {
    try {
      const s = await subsunccionJuridica(
        hechosParaSubsumir,
        p,
        caso.materiaPrincipal,
        caso.problemasJuridicos.map((pj) => pj.descripcion),
        { temperature: 0.1 }
      );
      subsunciones.push(s);
    } catch (e) {
      console.warn("[pipeline] Error en subsunción:", e);
    }
  }
  const tSubsuncionFin = Date.now();

  // ── 4. Generación del informe jurídico fundamentado ──
  const tGeneracion = Date.now();
  const informe = await generarInformeJuridico(caso, fragmentosRecuperados, subsunciones, entrada.audiencia);
  const tGeneracionFin = Date.now();

  // ── 5. Validación normativa de citas ──
  const tValidacion = Date.now();
  const citasValidadas = await validarCitasDelInforme(informe, fragmentosRecuperados);
  const tValidacionFin = Date.now();

  // ── 6. Determinar nivel de incertidumbre ──
  const citasNoValidadas = citasValidadas.filter((c) => !c.esFiel || !c.esAplicable).length;
  const nivelIncertidumbre: PipelineSalida["nivelIncertidumbre"] =
    !informe || fragmentosRecuperados.length === 0 || citasValidadas.length === 0
      ? "critico"
      : citasNoValidadas === citasValidadas.length
        ? "critico"
        : citasNoValidadas > 0 || subsunciones.length < Math.min(caso.pretensiones.length, 5)
          ? "alto"
          : "medio";

  const fuentesOficiales = fragmentosRecuperados
    .filter((f) => f.urlOficial)
    .map((f) => ({
      identificador: f.identificador,
      nombre: f.norma ?? "Norma jurídica",
      url: f.urlOficial,
      vigente: f.vigente,
    }));

  return {
    casoEstructurado: caso,
    fragmentosRecuperados,
    subsunciones,
    informe,
    citasValidadas,
    nivelIncertidumbre,
    fuentesOficiales,
    metricas: {
      extraccionMs: tExtraccionFin - tExtraccion,
      recuperacionMs: tRecuperacionFin - tRecuperacion,
      subsuncionMs: tSubsuncionFin - tSubsuncion,
      generacionMs: tGeneracionFin - tGeneracion,
      validacionMs: tValidacionFin - tValidacion,
      totalMs: Date.now() - t0,
    },
  };
}

// ── Generación del informe jurídico ─────────────────────────────────────────

async function generarInformeJuridico(
  caso: CasoEstructurado,
  fragmentos: FragmentoRecuperado[],
  subsunciones: Subsuncion[],
  audiencia: "persona" | "abogado"
): Promise<InformeJuridico | null> {
  const fragmentosTexto = fragmentos
    .map((f) => `## ${f.norma ?? "Norma"}, Art. ${f.articulo ?? "N/A"}\n${f.texto}\nFuente: ${f.urlOficial}\n`)
    .join("\n");

  const subsuncionesTexto = subsunciones
    .map((s) => `## ${s.pretension}\nNorma: ${s.fundamentoNormativo}\nConclusión: ${s.conclusion}\n`)
    .join("\n");

  const systemPrompt = audiencia === "abogado"
    ? `Eres un abogado litigante senior en Chile. Genera un informe jurídico fundamentado ÚNICAMENTE con las fuentes oficiales proporcionadas. No inventes artículos, sentencias ni plazos. Si una afirmación no puede fundamentarse, indícala con incertidumbre.`
    : `Eres un orientador legal chileno. Explica de forma clara y sencilla qué está ocurriendo, qué significa jurídicamente, qué información falta y qué pasos seguir. No uses jerga innecesaria. No inventes artículos ni plazos. Si no hay fuentes oficiales, entrega únicamente orientación preliminar y declara expresamente que no se verificó la legislación.`

  const mensajes: Array<{ role: "system" | "user"; content: string }> = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content: `
CASO: ${caso.materiaPrincipal}
HECHOS: ${caso.hechos.map((h) => h.descripcion).join("; ")}
PRETENSIONES: ${caso.pretensiones.join("; ")}
PROBLEMAS JURÍDICOS: ${caso.problemasJuridicos.map((p) => p.descripcion).join("; ")}

FUENTES OFICIALES DISPONIBLES:
${fragmentosTexto}

SUBSUNCIONES JURÍDICAS:
${subsuncionesTexto}

INFORMACIÓN FALTANTE: ${caso.informacionFaltante.join("; ")}

Genera un informe jurídico completo con los campos del esquema proporcionado.
      `,
    },
  ];

  try {
    const resultado = await generateWithSchema(InformeJuridicoSchema, mensajes, {
      temperature: 0.2,
      maxTokens: 6000,
      reasoningEffort: "medium",
    });

    return resultado.data as InformeJuridico;
  } catch (e) {
    console.warn("[pipeline] Error generando informe:", e);
    return null;
  }
}

// ── Validación de citas del informe ─────────────────────────────────────────

async function validarCitasDelInforme(
  informe: InformeJuridico | null,
  fragmentos: FragmentoRecuperado[]
): Promise<PipelineSalida["citasValidadas"]> {
  const citas: PipelineSalida["citasValidadas"] = [];

  if (!informe) return citas;

  // Extraer referencias de marco normativo y referencias oficiales
  const referencias = [
    ...informe.marcoNormativo.map((m) => ({
      identificador: m.norma,
      textoCitado: m.textoOficial,
      explicacion: m.explicacion,
    })),
    ...informe.referenciasOficiales.map((r) => ({
      identificador: r,
      textoCitado: "",
      explicacion: "",
    })),
  ];

  for (const ref of referencias) {
    const frag = fragmentos.find((f) => f.identificador === ref.identificador || f.norma === ref.identificador);
    const esFiel = frag ? ref.textoCitado.includes(frag.texto.slice(0, 50)) : false;
    const esAplicable = frag ? frag.vigente : false;

    citas.push({
      identificador: ref.identificador,
      textoCitado: ref.textoCitado,
      fuenteId: frag?.id ?? "",
      esFiel,
      esAplicable,
      motivoNoAplicable: !esAplicable ? "No vigente o no encontrada en fuentes oficiales" : undefined,
    });
  }

  return citas;
}
