// extractFacts.ts — Extracción estructurada de hechos mediante LLM con salida
// estructurada (Zod). Fusiona clasificación de materia y extracción de hechos
// en una sola llamada cuando resulta viable.
//
// Flujo:
//   Relato del usuario -> LLM (structured output) -> Hechos, materias, partes,
//   problemas jurídicos, pretensiones, información faltante, consultas de
//   recuperación normativa y jurisprudencial.
//
// Cada hecho conserva su referencia al fragmento original del relato.
// No se inventa información faltante. Los hechos alegados se distinguen de los
// acreditados.

import { generateWithSchema, type LLMMessage } from "../../llmEngine.js";
import {
  MateriaClasificacionSchema,
  HechosExtraccionSchema,
  ProblemaJuridicoSchema,
  RecuperacionNormativaSchema,
} from "../../llm/schemas.js";

type MateriaClasificacion = z.infer<typeof MateriaClasificacionSchema>;
type HechosExtraccion = z.infer<typeof HechosExtraccionSchema>;
type ProblemaJuridico = z.infer<typeof ProblemaJuridicoSchema>;
type ConsultaNorma = z.infer<typeof RecuperacionNormativaSchema>["consultas"][number];

export interface HechoExtraido {
  descripcion: string;
  tipo: "acreditado" | "alegado" | "controvertido" | "desconocido";
  fragmentoOriginal: string;
  fecha?: string;
  monto?: string;
}

export interface ParteIdentificada {
  nombre: string;
  rol: "demandante" | "demandado" | "tercero";
  rut?: string;
}

export interface CasoEstructurado {
  materiaPrincipal: string;
  materiasSecundarias: string[];
  problemasJuridicos: ProblemaJuridico[];
  tipoProcedimiento: string;
  posicionProcesal: string;
  partes: ParteIdentificada[];
  hechos: HechoExtraido[];
  documentos: string[];
  pretensiones: string[];
  excepcionesPosibles: string[];
  estadoProcesal: string;
  informacionFaltante: string[];
  consultasNormativa: ConsultaNorma[];
  consultasJurisprudencial: string[];
  confianza: number;
  razon: string;
}

// ── Esquema Zod combinado para extracción en una sola llamada ───────────────

import { z } from "zod";

const CasoEstructuradoSchema = z.object({
  materiaPrincipal: z.string(),
  materiasSecundarias: z.array(z.string()).default([]),
  problemasJuridicos: z.array(z.object({
    descripcion: z.string(),
    materia: z.string(),
    normasRelevantes: z.array(z.string()).default([]),
    pretension: z.string(),
    esPrimaria: z.boolean().default(false),
  })).default([]),
  tipoProcedimiento: z.string(),
  posicionProcesal: z.string(),
  partes: z.array(z.object({
    nombre: z.string(),
    rol: z.enum(["demandante", "demandado", "tercero"]),
    rut: z.string().optional(),
  })).default([]),
  hechos: z.array(z.object({
    descripcion: z.string(),
    tipo: z.enum(["acreditado", "alegado", "controvertido", "desconocido"]),
    fragmentoOriginal: z.string(),
    fecha: z.string().optional(),
    monto: z.string().optional(),
  })).default([]),
  documentos: z.array(z.string()).default([]),
  pretensiones: z.array(z.string()).default([]),
  excepcionesPosibles: z.array(z.string()).default([]),
  estadoProcesal: z.string(),
  informacionFaltante: z.array(z.string()).default([]),
  consultasNormativa: z.array(z.object({
    identificador: z.string(),
    motivo: z.string(),
    articulosEsperados: z.array(z.string()).optional(),
  })).default([]),
  consultasJurisprudencial: z.array(z.string()).default([]),
  confianza: z.number().min(0).max(1).default(0.5),
  razon: z.string(),
});

type CasoEstructuradoInput = z.infer<typeof CasoEstructuradoSchema>;

// ── Función principal de extracción ─────────────────────────────────────────

export async function extraerHechosEstructurados(
  relato: string,
  documentos: string[] = [],
  opts?: {
    temperature?: number;
    signal?: AbortSignal;
  }
): Promise<CasoEstructurado> {
  const textoDocumentos = documentos.length > 0
    ? `\n\nDOCUMENTOS ADJUNTOS:\n${documentos.map((d, i) => `--- Documento ${i + 1} ---\n${d}\n`).join("")}`
    : "";

  const systemPrompt = `Eres un asistente jurídico experto en derecho chileno. Tu tarea es extraer de forma estructurada los hechos, partes, materias y problemas jurídicos de un relato de caso.

REGLAS:
1. Extrae SOLO lo que el texto dice. Nunca inventes nombres, fechas, montos, RUT ni hechos.
2. Distingue hechos acreditados (con documento que los respalde) de hechos alegados (solo dichos por el usuario) y controvertidos (en disputa entre partes).
3. Si un dato no está en el texto, usa null o array vacío. NO inventes información faltante.
4. Identifica la materia jurídica principal y secundarias si las hay.
5. Para cada problema jurídico, identifica las normas potencialmente aplicables (código, ley, artículo).
6. Genera consultas de recuperación normativa (identificadores de ley) y jurisprudencial (términos de búsqueda).
7. Indica el nivel de confianza y la razón de tu clasificación.
8. Responde en español chileno.

ESQUEMA DE SALIDA: Debes devolver un objeto JSON con los campos: materiaPrincipal, materiasSecundarias, problemasJuridicos, tipoProcedimiento, posicionProcesal, partes, hechos, documentos, pretensiones, excepcionesPosibles, estadoProcesal, informacionFaltante, consultasNormativa, consultasJurisprudencial, confianza, razon.`;

  const userPrompt = `RELATO DEL USUARIO:\n"""\n${relato}\n"""\n${textoDocumentos}\n\nExtrae la información estructurada del caso.`;


  const messages: LLMMessage[] = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ];

  const resultado = await generateWithSchema(CasoEstructuradoSchema, messages, {
    temperature: opts?.temperature ?? 0.1,
    maxTokens: 4096,
    reasoningEffort: "low",
    signal: opts?.signal,
  });

  const data = resultado.data as CasoEstructuradoInput;

  return {
    materiaPrincipal: data.materiaPrincipal,
    materiasSecundarias: data.materiasSecundarias,
    problemasJuridicos: data.problemasJuridicos.map((p) => ({
      descripcion: p.descripcion,
      materia: p.materia,
      normasRelevantes: p.normasRelevantes,
      pretension: p.pretension,
      esPrimaria: p.esPrimaria,
    })),
    tipoProcedimiento: data.tipoProcedimiento,
    posicionProcesal: data.posicionProcesal,
    partes: data.partes.map((p) => ({
      nombre: p.nombre,
      rol: p.rol as "demandante" | "demandado" | "tercero",
      rut: p.rut,
    })),
    hechos: data.hechos.map((h) => ({
      descripcion: h.descripcion,
      tipo: h.tipo as "acreditado" | "alegado" | "controvertido" | "desconocido",
      fragmentoOriginal: h.fragmentoOriginal,
      fecha: h.fecha,
      monto: h.monto,
    })),
    documentos: data.documentos,
    pretensiones: data.pretensiones,
    excepcionesPosibles: data.excepcionesPosibles,
    estadoProcesal: data.estadoProcesal,
    informacionFaltante: data.informacionFaltante,
    consultasNormativa: data.consultasNormativa.map((c) => ({
      identificador: c.identificador,
      motivo: c.motivo,
      articulosEsperados: c.articulosEsperados,
    })),
    consultasJurisprudencial: data.consultasJurisprudencial,
    confianza: data.confianza,
    razon: data.razon,
  };
}
