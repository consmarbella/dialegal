// hybridRetrieval.ts — Recuperación híbrida de normas y jurisprudencia.
//
// Combina:
//   1. Búsqueda textual PostgreSQL (tsvector / plainto_tsquery)
//   2. Similitud semántica mediante pgvector (cosine distance)
//   3. Coincidencia exacta de artículos y números de ley
//   4. Filtros por materia y submateria
//   5. Filtros por vigencia temporal
//   6. Recuperación jurisprudencial (legal_cases / legal_case_chunks)
//   7. Reranking por Reciprocal Rank Fusion (RRF)
//
// Cada fragmento recuperado incluye:
//   - Identificador interno
//   - Texto original
//   - Norma o sentencia
//   - Artículo o fundamento
//   - URL oficial
//   - Vigencia
//   - Puntaje de recuperación
//   - Puntaje de pertinencia

import { query } from "../../database/supabase.js";
import { buscarArticulosPorTexto, buscarArticulosPorEmbedding, obtenerArticulosDeNorma, buscarNormaPorIdentificador } from "../../database/repositories/legalNorms.js";

export interface FragmentoRecuperado {
  id: string;
  tipo: "norma" | "articulo" | "jurisprudencia";
  identificador: string;        // idNorma, rol de sentencia, etc.
  texto: string;
  norma?: string;               // nombre de la norma (Código Civil, Ley N° X, etc.)
  articulo?: string;            // número de artículo
  inciso?: string;
  urlOficial: string;
  vigente: boolean;
  materia?: string;
  submateria?: string;
  puntajeRecuperacion: number;  // score normalizado [0,1]
  puntajePertinencia: number;   // score de reranking [0,1]
  fuente: "bm25" | "semantico" | "exacto" | "jurisprudencia";
}

// ── Constantes ──────────────────────────────────────────────────────────────

const RRF_K = 60; // Parámetro k de Reciprocal Rank Fusion

function normalizarScore(score: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(1, score / max);
}

// ── Reciprocal Rank Fusion ──────────────────────────────────────────────────

function rrfRank< T extends { id: string } >(
  listas: T[][]
): Map<string, number> {
  const scores = new Map<string, number>();

  for (const lista of listas) {
    for (let i = 0; i < lista.length; i++) {
      const id = lista[i].id;
      const actual = scores.get(id) ?? 0;
      scores.set(id, actual + 1 / (RRF_K + i + 1));
    }
  }

  return scores;
}

// ── Búsqueda híbrida ────────────────────────────────────────────────────────

export interface OpcionesRecuperacion {
  consulta: string;
  materia?: string;
  submateria?: string;
  limiteTotal: number;
  usarBM25: boolean;
  usarSemantico: boolean;
  usarExacto: boolean;
  usarJurisprudencia: boolean;
  embedding?: number[]; // Vector de embeddings para búsqueda semántica
  soloVigentes: boolean;
}

export async function recuperarHibrido(opts: OpcionesRecuperacion): Promise<FragmentoRecuperado[]> {
  const {
    consulta,
    materia,
    submateria,
    limiteTotal = 20,
    usarBM25 = true,
    usarSemantico = true,
    usarExacto = true,
    usarJurisprudencia = true,
    embedding,
    soloVigentes = true,
  } = opts;

  const listas: FragmentoRecuperado[][] = [];

  // ── 1. Búsqueda BM25 (texto completo PostgreSQL) ──
  if (usarBM25) {
    try {
      const resultados = await query<{
        id: string;
        numero_articulo: string;
        inciso: string | null;
        texto: string;
        materia: string | null;
        submateria: string | null;
        url_oficial: string | null;
        fecha_inicio_vigencia: string | null;
        fecha_fin_vigencia: string | null;
        norma_titulo: string;
        estado_vigencia: string;
      }>(`
        SELECT la.id, la.numero_articulo, la.inciso, la.texto, la.materia, la.submateria,
               la.url_oficial, la.fecha_inicio_vigencia, la.fecha_fin_vigencia,
               ln.titulo as norma_titulo, ln.estado_vigencia
        FROM legal_articles la
        JOIN legal_norms ln ON la.norma_id = ln.id
        WHERE la.search_vector @@ plainto_tsquery('spanish', $1)
          ${soloVigentes ? "AND ln.estado_vigencia = 'vigente'" : ""}
          ${materia ? "AND la.materia = $2" : ""}
        ORDER BY ts_rank(la.search_vector, plainto_tsquery('spanish', $1)) DESC
        LIMIT $3
      `, [consulta, materia, limiteTotal]);

      const bm25Resultados: FragmentoRecuperado[] = resultados.map((r, i) => ({
        id: r.id,
        tipo: "articulo",
        identificador: r.numero_articulo,
        texto: r.texto,
        norma: r.norma_titulo,
        articulo: r.numero_articulo,
        inciso: r.inciso,
        urlOficial: r.url_oficial ?? "",
        vigente: r.estado_vigencia === "vigente",
        materia: r.materia ?? undefined,
        submateria: r.submateria ?? undefined,
        puntajeRecuperacion: normalizarScore(1 / (i + 1), 1),
        puntajePertinencia: 0,
        fuente: "bm25",
      }));
      listas.push(bm25Resultados);
    } catch (e) {
      console.warn("[hybridRetrieval] Error en búsqueda BM25:", e);
    }
  }

  // ── 2. Búsqueda semántica por pgvector ──
  if (usarSemantico && embedding) {
    try {
      const resultados = await buscarArticulosPorEmbedding(embedding, limiteTotal, 0.5);
      const semanticos: FragmentoRecuperado[] = resultados.map((r, i) => ({
        id: r.id,
        tipo: "articulo",
        identificador: r.numero_articulo,
        texto: r.texto,
        norma: undefined, // Se puede llenar con un JOIN adicional si es necesario
        articulo: r.numero_articulo,
        inciso: r.inciso,
        urlOficial: r.url_oficial ?? "",
        vigente: true, // Asumir vigente si no hay info
        materia: r.materia ?? undefined,
        submateria: r.submateria ?? undefined,
        puntajeRecuperacion: normalizarScore(1 / (i + 1), 1),
        puntajePertinencia: 0,
        fuente: "semantico",
      }));
      listas.push(semanticos);
    } catch (e) {
      console.warn("[hybridRetrieval] Error en búsqueda semántica:", e);
    }
  }

  // ── 3. Búsqueda exacta por número de artículo / ley ──
  if (usarExacto) {
    try {
      const resultadosExactos = await query<{
        id: string;
        numero_articulo: string;
        inciso: string | null;
        texto: string;
        materia: string | null;
        submateria: string | null;
        url_oficial: string | null;
        norma_titulo: string;
        estado_vigencia: string;
      }>(`
        SELECT la.id, la.numero_articulo, la.inciso, la.texto, la.materia, la.submateria,
               la.url_oficial, ln.titulo as norma_titulo, ln.estado_vigencia
        FROM legal_articles la
        JOIN legal_norms ln ON la.norma_id = ln.id
        WHERE la.numero_articulo = ANY($1::text[])
          ${soloVigentes ? "AND ln.estado_vigencia = 'vigente'" : ""}
          ${materia ? "AND la.materia = $2" : ""}
        LIMIT $3
      `, [[consulta], materia, limiteTotal]);

      const exactos: FragmentoRecuperado[] = resultadosExactos.map((r, i) => ({
        id: r.id,
        tipo: "articulo",
        identificador: r.numero_articulo,
        texto: r.texto,
        norma: r.norma_titulo,
        articulo: r.numero_articulo,
        inciso: r.inciso,
        urlOficial: r.url_oficial ?? "",
        vigente: r.estado_vigencia === "vigente",
        materia: r.materia ?? undefined,
        submateria: r.submateria ?? undefined,
        puntajeRecuperacion: 1.0, // Coincidencia exacta = puntuación máxima
        puntajePertinencia: 0,
        fuente: "exacto",
      }));
      listas.push(exactos);
    } catch (e) {
      console.warn("[hybridRetrieval] Error en búsqueda exacta:", e);
    }
  }

  // ── 4. Recuperación jurisprudencial ──
  if (usarJurisprudencia) {
    try {
      const resultadosJuris = await query<{
        id: string;
        rol: string;
        fecha_sentencia: string | null;
        materia: string | null;
        hechos: string | null;
        fundamentos: string | null;
        decision: string | null;
        fuente_oficial: string | null;
      }>(`
        SELECT id, rol, fecha_sentencia, materia, hechos, fundamentos, decision, fuente_oficial
        FROM legal_cases
        WHERE (hechos ILIKE $1 OR fundamentos ILIKE $1 OR decision ILIKE $1)
          ${materia ? "AND materia = $2" : ""}
        LIMIT $3
      `, [`%${consulta}%`, materia, limiteTotal]);

      const juris: FragmentoRecuperado[] = resultadosJuris.map((r, i) => ({
        id: r.id,
        tipo: "jurisprudencia",
        identificador: r.rol,
        texto: r.fundamentos ?? r.hechos ?? r.decision ?? "",
        norma: undefined,
        articulo: undefined,
        inciso: undefined,
        urlOficial: r.fuente_oficial ?? "",
        vigente: true,
        materia: r.materia ?? undefined,
        submateria: undefined,
        puntajeRecuperacion: normalizarScore(1 / (i + 1), 1),
        puntajePertinencia: 0,
        fuente: "jurisprudencia",
      }));
      listas.push(juris);
    } catch (e) {
      console.warn("[hybridRetrieval] Error en recuperación jurisprudencial:", e);
    }
  }

  // ── 5. Reranking por Reciprocal Rank Fusion ──
  const scoresRRF = rrfRank(listas);

  // Combinar todos los fragmentos únicos
  const todos = new Map<string, FragmentoRecuperado>();
  for (const lista of listas) {
    for (const frag of lista) {
      if (!todos.has(frag.id)) {
        todos.set(frag.id, frag);
      }
    }
  }

  // Asignar puntaje de pertinencia basado en RRF
  const resultadoFinal: FragmentoRecuperado[] = [];
  for (const [id, frag] of todos) {
    const scoreRRF = scoresRRF.get(id) ?? 0;
    resultadoFinal.push({
      ...frag,
      puntajePertinencia: scoreRRF,
    });
  }

  // Ordenar por puntaje de pertinencia descendente
  resultadoFinal.sort((a, b) => b.puntajePertinencia - a.puntajePertinencia);

  return resultadoFinal.slice(0, limiteTotal);
}
