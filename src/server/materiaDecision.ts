// Decisión semántica primaria. El clasificador léxico queda disponible para evaluación y rollback explícito.

import { clasificarMateria, resolverMateria, MATERIAS, normalizarAreaDeclarada, type SlugMateria, type ResolucionMateria } from "../../materias.js";
import { soporteCorpusMaterias } from "./materiaCorpus.js";
import { expandirJergaChile } from "./jergaChile.js";
import { decidirMateriaLLM } from "./materiaLLM.js";
import { resolverMateriaSemantica } from "./materiaPolicy.js";

const TODAS: SlugMateria[] = [
  "civil", "laboral", "familia", "penal", "administrativo", "constitucional", "transito",
];

export function decidirMateria(
  areaDeclarada: string | null | undefined,
  texto: string,
): ResolucionMateria {
  const textoClas = expandirJergaChile(texto || "");
  const clas = clasificarMateria(textoClas);
  // Top 2-3 candidatos del regex; si se abstuvo (sin señales), todas las
  // materias con corpus (el corpus es la última opción antes de indeterminada).
  const candidatos = clas.scores.length
    ? clas.scores.slice(0, 3).map((x) => x.slug)
    : TODAS;
  const soporte = candidatos.length ? soporteCorpusMaterias(textoClas, candidatos) : [];
  return resolverMateria(areaDeclarada, textoClas, soporte);
}

/** Confianza mínima del respaldo LLM para aceptar su clasificación. */
const CONFIANZA_LLM_MIN = 0.6;

async function decidirMateriaLegacy(
  areaDeclarada: string | null | undefined,
  texto: string,
  clients?: any | any[] | null,
): Promise<ResolucionMateria> {
  const base = decidirMateria(areaDeclarada, texto);
  // Duda = el determinista no concluyó por sí solo: se abstuvo, su advertencia
  // es de debilidad/ambigüedad, o desempató por corpus (una sugerencia léxica
  // BM25 que por diseño "requiere confirmación" — un caso sin señales puede
  // quedar mal sugerido por léxico: A006, empresa de eventos en quiebra, se
  // sugería administrativo y es civil).
  const duda = base.origen === "indeterminada"
    || base.origen === "corpus"
    || (!!base.advertencia && /materia_ambigua|materia_sugerida/.test(base.advertencia));
  if (!duda || !clients || !(texto || "").trim()) return base;

  const llm = await decidirMateriaLLM(clients, texto);
  if (!llm || !llm.slug || llm.confianza < CONFIANZA_LLM_MIN) {
    return {
      ...base,
      advertencia: `${base.advertencia ? `${base.advertencia} ` : ""}[respaldo LLM consultado y no concluyó (confianza ${llm?.confianza ?? 0}): se mantiene la decisión determinista.]`,
    };
  }
  const declarada = normalizarAreaDeclarada(areaDeclarada);
  const secundaria = llm.secundaria && llm.secundaria !== llm.slug
    ? llm.secundaria
    : base.materiaSecundaria;
  return {
    ...base,
    slug: llm.slug,
    origen: "llm",
    materiaSecundaria: secundaria,
    conflicto: declarada && declarada !== llm.slug
      ? `materia_decidida_por_llm: el usuario declaró "${MATERIAS[declarada].nombre}" y el modelo de respaldo clasificó "${MATERIAS[llm.slug].nombre}". La plataforma sigue al respaldo; confirma la materia si el relato está incompleto.`
      : base.conflicto,
    advertencia: `materia_decidida_por_llm (confianza ${llm.confianza}): ${llm.razones}. Respaldo consultado porque las señales deterministas se abstuvieron o empataron.`,
  };
}


/** Por defecto LLM-first. Rollback explícito: LEGAL_MATERIA_MODE=legacy. */
export function usaMateriaLegacy(): boolean {
  return process.env.LEGAL_MATERIA_MODE === "legacy";
}

export async function decidirMateriaHibrida(
  areaDeclarada: string | null | undefined,
  texto: string,
  clients?: any | any[] | null,
): Promise<ResolucionMateria> {
  if (usaMateriaLegacy()) return decidirMateriaLegacy(areaDeclarada, texto, clients);
  const declarada = normalizarAreaDeclarada(areaDeclarada);
  const relato = (texto || "").trim();
  const llm = clients && relato ? await decidirMateriaLLM(clients, relato) : null;
  return resolverMateriaSemantica(declarada, relato, llm);
}
