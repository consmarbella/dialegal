// subsumption.ts — Subsunción jurídica: relaciona hechos concretos con
// requisitos jurídicos y normas aplicables.
//
// Para cada pretensión, excepción o acción jurídica, identifica:
//   - Fundamento normativo
//   - Requisitos legales
//   - Requisitos satisfechos / no acreditados
//   - Evidencia necesaria
//   - Riesgos procesales
//   - Argumentos de la contraparte
//   - Procedimiento aplicable y plazos
//   - Conclusión condicionada a los hechos disponibles

import { z } from "zod";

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

export type Subsuncion = z.infer<typeof SubsuncionSchema>;

export interface HechoParaSubsumir {
  descripcion: string;
  tipo: "acreditado" | "alegado" | "controvertido" | "desconocido";
  fragmentoOriginal: string;
}

export interface RequisitoJuridico {
  descripcion: string;
  norma: string;
  articulo?: string;
  satisfecho: boolean;
  evidencia: string;
}

/**
 * Realiza subsunción jurídica: dado un conjunto de hechos y una norma
 * aplicable, determina si los requisitos de la norma están satisfechos.
 *
 * Esta función es determinista en su estructura (usa el LLM para razonar
 * sobre la subsunción) pero con salida estructurada validada por Zod.
 */
export async function subsunccionJuridica(
  hechos: HechoParaSubsumir[],
  pretension: string,
  fundamentoNormativo: string,
  requisitos: string[],
  opts?: {
    temperature?: number;
    signal?: AbortSignal;
  }
): Promise<Subsuncion> {
  const { generateWithSchema } = await import("../../llmEngine.js");

  const hechosTexto = hechos.map((h, i) =>
    `${i + 1}. [${h.tipo.toUpperCase()}] ${h.descripcion} (Fragmento: "${h.fragmentoOriginal.slice(0, 100)}...")`
  ).join("\n");

  const mensajes = [
    {
      role: "system" as const,
      content: `Eres un jurista experto en derecho procesal chileno. Tu tarea es realizar una subsunción jurídica: relacionar hechos concretos con requisitos de una norma jurídica y determinar si la pretensión procede.

REGLAS:
1. No asumas hechos que no estén en la lista proporcionada.
2. Si un requisito no tiene evidencia en los hechos, márcalo como no acreditado.
3. Distingue hechos acreditados (con documento) de alegados (solo dichos por el usuario).
4. Identifica riesgos procesales y argumentos de la contraparte.
5. La conclusión debe ser condicionada a los hechos disponibles (no garantizar resultado judicial).
6. Responde en español chileno.`,
    },
    {
      role: "user" as const,
      content: `
HECHOS DEL CASO:
${hechosTexto}

PRETENSIÓN: ${pretension}
FUNDAMENTO NORMATIVO: ${fundamentoNormativo}
REQUISITOS LEGALES A EVALUAR:
${requisitos.map((r, i) => `${i + 1}. ${r}`).join("\n")}

Realiza la subsunción jurídica completa.
      `,
    },
  ];

  const resultado = await generateWithSchema(SubsuncionSchema, mensajes, {
    temperature: opts?.temperature ?? 0.1,
    maxTokens: 4096,
    reasoningEffort: "medium",
    signal: opts?.signal,
  });

  return resultado.data;
}

/**
 * Ejecuta subsunción para múltiples pretensiones de un caso.
 */
export async function subsunccionMultipla(
  casos: Array<{
    pretension: string;
    fundamentoNormativo: string;
    requisitos: string[];
    hechos: HechoParaSubsumir[];
  }>,
  opts?: { temperature?: number; signal?: AbortSignal }
): Promise<Subsuncion[]> {
  const resultados: Subsuncion[] = [];

  for (const c of casos) {
    const s = await subsunccionJuridica(
      c.hechos,
      c.pretension,
      c.fundamentoNormativo,
      c.requisitos,
      opts
    );
    resultados.push(s);
  }

  return resultados;
}
