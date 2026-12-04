// Orquestación del pipeline LegalHelp (capas ①–⑨).
// ① Regex materia + negación + anclas  (materias.ts)
// ② Jerga/sinónimos                   (jergaChile.ts)
// ③ BM25 corpus desempate             (materiaCorpus.ts)
// ④ Citas + BCN XML                   (bcnLeyChile.ts)
// ⑤⑥ Slots + subsunción               (subsumpcion.ts)
// ⑦ Juris filtrada por área           (jurisprudenciaChile.ts)
// ⑧ LLM                               (llmEngine / draft)
// ⑨ Lint + validador                  (lintTactico / validador*)

import { decidirMateria, decidirMateriaHibrida, usaMateriaLegacy } from "./materiaDecision.js";
import { expandirJergaChile } from "./jergaChile.js";
import {
  extraerHechosTipificados,
  aplicarSubsuncion,
  bloquePromptSubsuncion,
  type HechosTipificados,
  type HipotesisSubsuncion,
} from "./subsumpcion.js";
import type { ResolucionMateria } from "../../materias.js";

export interface ResultadoPipelinePrevio {
  textoParaClasificar: string;
  resolucionMateria: ResolucionMateria;
  hechos: HechosTipificados;
  hipotesis: HipotesisSubsuncion[];
  bloqueSubsuncion: string;
}

/**
 * Capas ①②③⑤⑥ antes del LLM: jerga → materia (regex+corpus) → slots → hipótesis.
 * BCN (④) y juris (⑦) se resuelven async en los handlers existentes.
 *
 * Modo semántico: clasificación LLM primaria; las hipótesis léxicas solo se usan en modo legacy u offline.
 */
export async function ejecutarPipelinePrevio(
  textoCrudo: string,
  areaDeclarada?: string | null,
  clients?: any | any[] | null,
): Promise<ResultadoPipelinePrevio> {
  const textoParaClasificar = expandirJergaChile(textoCrudo || "");
  const resolucionMateria = clients
    ? await decidirMateriaHibrida(areaDeclarada, textoCrudo, clients)
    : decidirMateria(areaDeclarada, textoParaClasificar);
  // No convertir coincidencias léxicas en hipótesis jurídicas en modo semántico.
  const legacy = usaMateriaLegacy() || !clients;
  const hechos = extraerHechosTipificados(legacy ? textoParaClasificar : "");
  const hipotesis = legacy ? aplicarSubsuncion(hechos) : [];
  const bloqueSubsuncion = bloquePromptSubsuncion(hipotesis, hechos);
  return { textoParaClasificar, resolucionMateria, hechos, hipotesis, bloqueSubsuncion };
}
