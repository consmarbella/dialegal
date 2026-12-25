// legalNorms.ts — Repositorio de normas legales (legal_norms, legal_articles).
// Operaciones de lectura y escritura idempotentes.

import { query, queryOne } from "../supabase.js";

export interface LegalNorm {
  id: string;
  tipo_norma: string;
  numero_norma: string | null;
  titulo: string;
  organismo: string | null;
  fecha_publicacion: string | null;
  fuente_oficial: string | null;
  estado_vigencia: string;
  fecha_actualizacion: string;
  hash_contenido: string;
}

export interface LegalArticle {
  id: string;
  norma_id: string;
  numero_articulo: string;
  inciso: string | null;
  texto: string;
  materia: string | null;
  submateria: string | null;
  fecha_inicio_vigencia: string | null;
  fecha_fin_vigencia: string | null;
  url_oficial: string | null;
  hash_contenido: string;
}

/** Buscar una norma por identificador (número de ley o clave semilla). */
export async function buscarNormaPorIdentificador(
  tipoNorma: string,
  numeroNorma: string
): Promise<LegalNorm | null> {
  return queryOne<LegalNorm>(
    `SELECT * FROM legal_norms WHERE tipo_norma = $1 AND numero_norma = $2 LIMIT 1`,
    [tipoNorma, numeroNorma]
  );
}

/** Insertar o actualizar una norma (idempotente por hash_contenido). */
export async function upsertNorma(norma: Omit<LegalNorm, "id">): Promise<string> {
  const existente = await queryOne<{ id: string; hash_contenido: string }>(
    `SELECT id, hash_contenido FROM legal_norms WHERE tipo_norma = $1 AND numero_norma = $2 LIMIT 1`,
    [norma.tipo_norma, norma.numero_norma ?? ""]
  );

  if (existente && existente.hash_contenido === norma.hash_contenido) {
    return existente.id;
  }

  if (existente) {
    await query(
      `UPDATE legal_norms SET
        titulo = $3, organismo = $4, fecha_publicacion = $5,
        fuente_oficial = $6, estado_vigencia = $7, fecha_actualizacion = now(),
        hash_contenido = $8, updated_at = now()
       WHERE id = $9`,
      [
        norma.tipo_norma, norma.numero_norma, norma.titulo, norma.organismo,
        norma.fecha_publicacion, norma.fuente_oficial, norma.estado_vigencia,
        norma.hash_contenido, existente.id,
      ]
    );
    return existente.id;
  }

  const res = await queryOne<{ id: string }>(
    `INSERT INTO legal_norms (tipo_norma, numero_norma, titulo, organismo, fecha_publicacion, fuente_oficial, estado_vigencia, hash_contenido)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [norma.tipo_norma, norma.numero_norma, norma.titulo, norma.organismo,
     norma.fecha_publicacion, norma.fuente_oficial, norma.estado_vigencia,
     norma.hash_contenido]
  );
  return res!.id;
}

/** Insertar un artículo de norma. */
export async function insertarArticulo(articulo: Omit<LegalArticle, "id">): Promise<string> {
  const res = await queryOne<{ id: string }>(
    `INSERT INTO legal_articles (norma_id, numero_articulo, inciso, texto, materia, submateria,
             fecha_inicio_vigencia, fecha_fin_vigencia, url_oficial, hash_contenido)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
    [articulo.norma_id, articulo.numero_articulo, articulo.inciso, articulo.texto,
     articulo.materia, articulo.submateria, articulo.fecha_inicio_vigencia,
     articulo.fecha_fin_vigencia, articulo.url_oficial, articulo.hash_contenido]
  );
  return res!.id;
}

/** Buscar artículos por texto (búsqueda full-text en español). */
export async function buscarArticulosPorTexto(
  texto: string,
  materia?: string,
  limite: number = 10
): Promise<LegalArticle[]> {
  if (materia) {
    return query<LegalArticle>(
      `SELECT * FROM legal_articles
       WHERE search_vector @@ plainto_tsquery('spanish', $1)
         AND materia = $2
       ORDER BY ts_rank(search_vector, plainto_tsquery('spanish', $1)) DESC
       LIMIT $3`,
      [texto, materia, limite]
    );
  }
  return query<LegalArticle>(
    `SELECT * FROM legal_articles
     WHERE search_vector @@ plainto_tsquery('spanish', $1)
     ORDER BY ts_rank(search_vector, plainto_tsquery('spanish', $1)) DESC
     LIMIT $2`,
    [texto, limite]
  );
}

/** Búsqueda semántica por similitud de coseno (pgvector). */
export async function buscarArticulosPorEmbedding(
  embedding: number[],
  limite: number = 10,
  umbral: number = 0.7
): Promise<LegalArticle[]> {
  return query<LegalArticle>(
    `SELECT *, 1 - (embedding <=> $1::vector) AS similitud
     FROM legal_articles
     WHERE embedding IS NOT NULL
       AND 1 - (embedding <=> $1::vector) > $2
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    [JSON.stringify(embedding), umbral, limite]
  );
}

/** Obtener artículos de una norma específica. */
export async function obtenerArticulosDeNorma(normaId: string): Promise<LegalArticle[]> {
  return query<LegalArticle>(
    `SELECT * FROM legal_articles WHERE norma_id = $1 ORDER BY numero_articulo`,
    [normaId]
  );
}
