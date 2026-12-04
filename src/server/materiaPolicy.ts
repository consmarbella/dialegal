// Política pura y comprobable sin red. La confianza declarada por el modelo no es una probabilidad calibrada.
import type { ResolucionMateria, SlugMateria } from "../../materias.js";
import type { MateriaLLM } from "./materiaLLM.js";

function normalizar(texto: string): string {
  return texto.normalize("NFC").replace(/\s+/g, " ").trim();
}

export function resolverMateriaSemantica(
  declarada: SlugMateria | null,
  relato: string,
  llm: MateriaLLM | null,
): ResolucionMateria {
  const original = normalizar(relato);
  const citas = (llm?.evidencia || []).map(normalizar).filter(c => c.length >= 8);
  const evidenciaValida = citas.length > 0 && citas.every(c => original.includes(c));
  const aceptada = !!llm?.slug && Number.isFinite(llm.confianza) && llm.confianza >= 0.6 && evidenciaValida;
  const slug = aceptada ? llm!.slug : null;
  const conflicto = declarada && slug && declarada !== slug
    ? `La materia declarada (${declarada}) difiere de la propuesta semántica (${slug}); confirmar antes de decidir la vía.`
    : null;
  return {
    slug,
    origen: aceptada ? "llm" : "indeterminada",
    conflicto,
    advertencia: aceptada
      ? `Propuesta semántica pendiente de validación jurídica. Evidencia textual: ${citas.join(" | ")}`
      : `Materia indeterminada: faltan antecedentes o una clasificación semántica respaldada. ${declarada ? "Área declarada por el usuario (no verificada): " + declarada + ". " : ""}Solicitar aclaración; no elegir vía ni plazo por coincidencias léxicas.`,
    clasificacion: {
      slug: null, scores: [], senales: [], margen: 0, negaciones: [],
      incumplimientos: [], conflictos: [], materiasFuertes: [],
      ambiguos: { evidencia: [], neutrales: [] }, desempateDirecto: false,
    },
    negaciones: [],
    materiaSecundaria: aceptada && llm!.secundaria !== slug ? llm!.secundaria : null,
  };
}
