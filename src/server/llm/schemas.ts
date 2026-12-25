// schemas.ts — Esquemas Zod para salida estructurada del LLM.
// Cada esquema valida la FORMA de la respuesta del modelo.

import { z } from "zod";

// ── Clasificación de materia ────────────────────────────────────────────────

export const MateriaClasificacionSchema = z.object({
  materiaPrincipal: z.string().describe("Materia jurídica principal del caso (civil, laboral, familia, penal, administrativo, constitucional, transito)"),
  materiasSecundarias: z.array(z.string()).optional().describe("Materias secundarias si el caso involucra más de una"),
  problemasJuridicos: z.array(z.string()).describe("Problemas jurídicos específicos identificados"),
  tipoProcedimiento: z.string().describe("Tipo de procedimiento aplicable"),
  posicionProcesal: z.string().describe("Posición procesal del usuario (demandante, demandado, tercero)"),
  confianza: z.number().min(0).max(1).describe("Confianza en la clasificación (0-1)"),
  razon: z.string().describe("Razón de la clasificación"),
});

// ── Extracción de hechos ────────────────────────────────────────────────────

export const HechoExtraidoSchema = z.object({
  descripcion: z.string().describe("Descripción del hecho"),
  tipo: z.enum(["acreditado", "alegado", "controvertido", "desconocido"]).describe("Estado de acreditación del hecho"),
  fragmentoOriginal: z.string().describe("Fragmento original del relato o documento del que se extrae"),
  fecha: z.string().optional().describe("Fecha ISO si se menciona"),
  monto: z.string().optional().describe("Monto en pesos chilenos si se menciona"),
});

export const HechosExtraccionSchema = z.object({
  hechos: z.array(HechoExtraidoSchema).describe("Lista de hechos extraídos"),
  partes: z.array(z.object({
    nombre: z.string(),
    rol: z.string().describe("demandante, demandado, tercero"),
    rut: z.string().optional(),
  })).optional().describe("Partes identificadas"),
  documentos: z.array(z.string()).optional().describe("Documentos mencionados"),
  informacionFaltante: z.array(z.string()).optional().describe("Información que falta para concluir"),
});

// ── Identificación de problemas jurídicos ───────────────────────────────────

export const ProblemaJuridicoSchema = z.object({
  descripcion: z.string().describe("Descripción del problema jurídico"),
  materia: z.string().describe("Materia relacionada"),
  normasRelevantes: z.array(z.string()).describe("Normas potencialmente aplicables (identificadores BCN)"),
  pretension: z.string().describe("Pretensión asociada al problema"),
  esPrimaria: z.boolean().describe("Si es un problema principal del caso"),
});

// ── Recuperación normativa ──────────────────────────────────────────────────

export const ConsultaNormaSchema = z.object({
  identificador: z.string().describe("Identificador de la norma (Ley N° X.XXX, Código X, etc.)"),
  motivo: z.string().describe("Por qué se consulta esta norma"),
  articulosEsperados: z.array(z.string()).optional().describe("Artículos que se esperan encontrar"),
});

export const RecuperacionNormativaSchema = z.object({
  consultas: z.array(ConsultaNormaSchema).describe("Consultas de normas a realizar"),
  prioritarias: z.array(z.string()).describe("Identificadores de normas prioritarias"),
});

// ── Subsunción jurídica ─────────────────────────────────────────────────────

export const SubsuncionSchema = z.object({
  pretension: z.string().describe("Pretensión jurídica"),
  fundamentoNormativo: z.string().describe("Norma que fundamenta la pretensión"),
  requisitos: z.array(z.string()).describe("Requisitos legales de la norma"),
  requisitosSatisfechos: z.array(z.string()).describe("Requisitos acreditados por los hechos"),
  requisitosNoAcreditados: z.array(z.string()).describe("Requisitos no acreditados"),
  evidenciaNecesaria: z.array(z.string()).describe("Evidencia que falta"),
  riesgosProcesales: z.array(z.string()).describe("Riesgos procesales identificados"),
  argumentoContraparte: z.array(z.string()).describe("Posibles argumentos de la contraparte"),
  procedimientoAplicable: z.string().describe("Procedimiento aplicable"),
  plazoPertinente: z.string().optional().describe("Plazo procesal relevante"),
  conclusion: z.string().describe("Conclusión jurídica condicionada a los hechos"),
});

// ── Validación de citas ─────────────────────────────────────────────────────

export const CitacionValidacionSchema = z.object({
  identificador: z.string().describe("Identificador interno de la fuente"),
  textoCitado: z.string().describe("Texto citado del artículo o norma"),
  fuenteId: z.string().describe("ID de la fuente recuperada"),
  esFiel: z.boolean().describe("Si la cita textual coincide con la fuente oficial"),
  esAplicable: z.boolean().describe("Si la norma es aplicable al caso"),
  motivoNoAplicable: z.string().optional().describe("Motivo si no es aplicable"),
});

// ── Informe jurídico ────────────────────────────────────────────────────────

export const InformeJuridicoSchema = z.object({
  resumenEjecutivo: z.string(),
  hechosAntecedentes: z.string(),
  problemasJuridicos: z.array(z.string()),
  marcoNormativo: z.array(z.object({
    norma: z.string(),
    articulo: z.string().optional(),
    textoOficial: z.string(),
    explicacion: z.string(),
  })),
  analisisPretensiones: z.array(z.string()),
  subsuncionJuridica: z.array(z.string()),
  jurisprudenciaPertinente: z.array(z.string()),
  argumentosFavorables: z.array(z.string()),
  argumentosDesfavorables: z.array(z.string()),
  estrategiaProcesal: z.string(),
  excepcionesDefensas: z.array(z.string()),
  riesgos: z.array(z.string()),
  pruebaNecesaria: z.array(z.string()),
  plazos: z.array(z.string()),
  peticionesPosibles: z.array(z.string()),
  conclusiones: z.string(),
  referenciasOficiales: z.array(z.string()),
  nivelIncertidumbre: z.enum(["bajo", "medio", "alto", "critico"]),
});
