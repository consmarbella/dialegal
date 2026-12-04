// legalSchemas.ts — FASE 3 del MASTER PLAN: Structured Outputs y Zod.
//
// Esquemas Zod para validar las respuestas estructuradas de los modelos LLM
// en el nuevo motor jurídico (§4 del MASTER PLAN). Se reutilizan los tipos
// existentes de caso.schema.ts cuando aplican.
//
// Cada esquema valida la FORMA de la respuesta del modelo, no la corrección
// jurídica. La corrección jurídica se valida en la capa de verificación
// (FASE 4: validación de citas contra BCN, validadorInforme, etc.).

import { z } from "zod";

// ── Tipos compartidos ──
const Fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const MontoClp = z.number().int().nonnegative().nullable();

// ── LegalFact ── Hecho con trazabilidad de origen ──
export const EstadoHecho = z.enum([
  "declarado_usuario",   // declarado por el usuario
  "acreditado_documental", // acreditado documentalmente
  "inferido",            // inferido por el sistema
  "controvertido",       // controvertido entre las partes
  "desconocido",         // desconocido / no consta
]);

export const LegalFactSchema = z.object({
  id: z.string().uuid(),
  descripcion: z.string().max(500),
  citaTextual: z.string().max(300).optional(),
  fecha: Fecha,
  estado: EstadoHecho,
  fuente: z.string().max(200).optional(), // documento, relato, acta, etc.
  materiasRelacionadas: z.array(z.string()).max(5).optional(),
});
export type LegalFact = z.infer<typeof LegalFactSchema>;

// ── LegalIssue ── Problema jurídico identificado ──
export const LegalIssueSchema = z.object({
  id: z.string().uuid(),
  descripcion: z.string().max(500),
  materia: z.string().max(60),
  normasRelevantes: z.array(z.string()).max(10),
  pretension: z.string().max(300),
  esPrimaria: z.boolean(),
});
export type LegalIssue = z.infer<typeof LegalIssueSchema>;

// ── LegalEvidence ── Evidencia documental ──
export const TipoEvidence = z.enum([
  "documento", "testimonio", "pericial", "confesional", "inspeccion", "otros",
]);

export const LegalEvidenceSchema = z.object({
  id: z.string().uuid(),
  descripcion: z.string().max(300),
  tipo: TipoEvidence,
  documentoAsociado: z.string().max(200).optional(),
  hechoQueAcredita: z.array(z.string().uuid()).max(10),
  admitida: z.boolean().optional(),
});
export type LegalEvidence = z.infer<typeof LegalEvidenceSchema>;

// ── LegalSource ── Fuente de norma o jurisprudencia ──
export const EstadoVerificacion = z.enum([
  "VERIFICADO",     // fuente recuperada y comprobada
  "NO_VERIFICADO",  // pendiente de comprobación
  "CONTROVERTIDO",  // interpretaciones divergentes
  "INSUFICIENTE",   // faltan antecedentes
]);

export const LegalSourceSchema = z.object({
  idInterno: z.string().max(100),   // identificador interno de fuente
  nombreNorma: z.string().max(200), // Código Civil, Ley N° X, etc.
  articulo: z.string().max(50).optional(),
  versionNormativa: z.string().max(100).optional(),
  fechaVigenciaRelevante: Fecha,
  fuenteOficial: z.string().max(300), // URL oficial (BCN, PJUD, etc.)
  fragmentoRespaldo: z.string().max(1000),
  explicacionAplicabilidad: z.string().max(500),
  limitaciones: z.string().max(300).optional(),
  estadoVerificacion: EstadoVerificacion,
});
export type LegalSource = z.infer<typeof LegalSourceSchema>;

// ── LegalCitation ── Cita textual verificada ──
export const LegalCitationSchema = z.object({
  idInterno: z.string().max(100),
  textoCitado: z.string().max(1000),
  fuenteId: z.string().max(100),
  esFiel: z.boolean(), // si la cita textual coincide con la fuente
  esAplicable: z.boolean(), // si la norma es aplicable al caso
  motivoNoAplicable: z.string().max(300).optional(),
});
export type LegalCitation = z.infer<typeof LegalCitationSchema>;

// ── ProceduralDeadline ── Plazo procesal ──
export const TipoPlazo = z.enum(["habiles", "corridos"]);

export const ProceduralDeadlineSchema = z.object({
  id: z.string().uuid(),
  tipoProcedimiento: z.string().max(100),
  tipoActuacion: z.string().max(100),
  fechaInicial: Fecha,
  fechaVencimientoEstimada: Fecha,
  reglaUtilizada: z.string().max(200),
  normaAplicable: z.string().max(200),
  tipoDias: TipoPlazo,
  datosFaltantes: z.array(z.string()).max(10),
  supuestos: z.array(z.string()).max(10),
  estadoVerificacion: EstadoVerificacion,
});
export type ProceduralDeadline = z.infer<typeof ProceduralDeadlineSchema>;

// ── ProceduralStrategy ── Estrategia procesal ──
export const ProceduralStrategySchema = z.object({
  viaProcesal: z.string().max(200),
  requisitos: z.array(z.string()).max(15),
  plazos: z.array(z.string()).max(10),
  documentosNecesarios: z.array(z.string()).max(15),
  alternativas: z.array(z.string()).max(10),
  riesgos: z.array(z.string()).max(10),
});
export type ProceduralStrategy = z.infer<typeof ProceduralStrategySchema>;

// ── LegalArgument ── Argumento jurídico ──
export const LegalArgumentSchema = z.object({
  id: z.string().uuid(),
  descripcion: z.string().max(1000),
  fundamentos: z.array(z.string().max(100)), // ids de LegalSource
  citasTextuales: z.array(z.string().max(100)), // ids de LegalCitation
  hechosApoyo: z.array(z.string().uuid()), // ids de LegalFact
  evidenciaApoyo: z.array(z.string().uuid()), // ids de LegalEvidence
  fortalezas: z.array(z.string()).max(10),
  debilidades: z.array(z.string()).max(10),
});
export type LegalArgument = z.infer<typeof LegalArgumentSchema>;

// ── CounterArgument ── Contraargumento ──
export const CounterArgumentSchema = z.object({
  id: z.string().uuid(),
  descripcion: z.string().max(1000),
  parteQueLoPlantea: z.enum(["demandante", "demandado", "tercero"]),
  fundamentos: z.array(z.string().max(100)),
  citasTextuales: z.array(z.string().max(100)),
  replicaSugerida: z.string().max(1000),
  probabilidadExito: z.enum(["alta", "media", "baja", "incierta"]),
});
export type CounterArgument = z.infer<typeof CounterArgumentSchema>;

// ── LegalRisk ── Riesgo jurídico ──
export const NivelRiesgo = z.enum(["bajo", "medio", "alto", "critico"]);

export const LegalRiskSchema = z.object({
  descripcion: z.string().max(500),
  nivel: NivelRiesgo,
  probabilidad: z.enum(["baja", "media", "alta"]),
  impacto: z.enum(["bajo", "medio", "alto"]),
  mitigacion: z.string().max(500),
  plazoParaMitigar: Fecha,
});
export type LegalRisk = z.infer<typeof LegalRiskSchema>;

// ── LegalReport ── Informe jurídico completo ──
export const LegalReportSchema = z.object({
  casoId: z.string().uuid(),
  materia: z.string().max(60),
  hechos: z.array(LegalFactSchema),
  issues: z.array(LegalIssueSchema),
  fuentes: z.array(LegalSourceSchema),
  citas: z.array(LegalCitationSchema),
  argumentos: z.array(LegalArgumentSchema),
  contraargumentos: z.array(CounterArgumentSchema),
  plazos: z.array(ProceduralDeadlineSchema),
  estrategias: z.array(ProceduralStrategySchema),
  riesgos: z.array(LegalRiskSchema),
  conclusiones: z.string().max(3000),
  incertidumbres: z.array(z.string()).max(20),
  fuentesNoVerificadas: z.array(z.string()).max(20),
  fechaGeneracion: z.string().datetime(),
  modeloUtilizado: z.string().max(100),
  proveedor: z.string().max(50),
  costoEstimadoUsd: z.number().nonnegative().optional(),
  latenciaMs: z.number().nonnegative().optional(),
});
export type LegalReport = z.infer<typeof LegalReportSchema>;

// ── LegalDraft ── Borrador de escrito judicial ──
export const TipoEscritoJudicial = z.enum([
  "demanda", "contestacion", "otrosi", "minuta", "recurso", "contrato",
]);

export const LegalDraftSchema = z.object({
  tipo: TipoEscritoJudicial,
  tribunal: z.string().max(200).optional(),
  rol: z.string().max(50).optional(),
  partes: z.array(z.object({
    nombre: z.string().max(200),
    rut: z.string().max(20).optional(),
    rolProcesal: z.string().max(60),
  })),
  encabezado: z.string().max(1000),
  hechos: z.string().max(5000),
  derecho: z.string().max(5000),
  petitorio: z.string().max(2000),
  otrosis: z.array(z.string()).max(10),
  firmas: z.array(z.string()).max(5),
  camposPendientes: z.array(z.string()).max(20), // [DATO FALTANTE: ...]
  fuentesCitadas: z.array(z.string().max(100)), // ids de LegalSource
  estadoVerificacion: EstadoVerificacion,
});
export type LegalDraft = z.infer<typeof LegalDraftSchema>;

// ── LegalCase ── Caso jurídico completo (vista estructurada) ──
export const LegalCaseSchema = z.object({
  id: z.string().uuid(),
  materia: z.string().max(60),
  materiaSecundaria: z.string().max(60).optional(),
  hechos: z.array(LegalFactSchema),
  issues: z.array(LegalIssueSchema),
  fuentes: z.array(LegalSourceSchema),
  plazos: z.array(ProceduralDeadlineSchema),
  estrategia: z.array(ProceduralStrategySchema),
  riesgos: z.array(LegalRiskSchema),
  informe: LegalReportSchema.optional(),
  borrador: LegalDraftSchema.optional(),
  fechaCreacion: z.string().datetime(),
  ultimaActualizacion: z.string().datetime(),
  version: z.string().max(20),
});
export type LegalCase = z.infer<typeof LegalCaseSchema>;

// ── Esquema de respuesta estructurada del LLM (para generateWithFallback) ──
// Este es el schema que se pasa como responseSchema a Gemini cuando se exige
// salida estructurada. Incluye solo los campos esenciales para no sobrecargar
// el contexto del modelo.
export const LLMRespuestaEstructuradaSchema = z.object({
  materia: z.string().max(60),
  confianza: z.number().min(0).max(1),
  hechosIdentificados: z.array(z.object({
    descripcion: z.string(),
    estado: EstadoHecho,
  })).max(20),
  issuesIdentificados: z.array(z.object({
    descripcion: z.string(),
    materia: z.string(),
  })).max(10),
  normasSugeridas: z.array(z.string()).max(15),
  plazosSugeridos: z.array(z.object({
    tipo: z.string(),
    dias: z.number().int().nonnegative(),
    fundamento: z.string(),
  })).max(10),
  faltantes: z.array(z.string()).max(10),
  incertidumbres: z.array(z.string()).max(10),
});
export type LLMRespuestaEstructurada = z.infer<typeof LLMRespuestaEstructuradaSchema>;
