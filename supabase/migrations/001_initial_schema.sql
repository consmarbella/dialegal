-- Migración 001: Esquema inicial del motor jurídico RAG de LegalHelp.cl
-- Tablas para legislación, jurisprudencia, casos y evaluaciones.
-- Compatible con PostgreSQL + pgvector (Supabase, Vercel Postgres, Neon).
--
-- No crear proyectos de pago. No eliminar tablas existentes sin autorización.
-- Ejecutar: psql -f supabase/migrations/001_initial_schema.sql

-- ── Extensión pgvector para búsqueda semántica ──────────────────────────────
CREATE EXTENSION IF NOT EXISTS vector;

-- ── Tabla: legal_norms ──────────────────────────────────────────────────────
-- Normas legales (leyes, códigos, decretos, etc.) recuperadas de BCN.
CREATE TABLE IF NOT EXISTS legal_norms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_norma TEXT NOT NULL CHECK (tipo_norma IN ('Ley', 'DFL', 'Codigo', 'Decreto', 'Otro')),
  numero_norma TEXT,
  titulo TEXT NOT NULL,
  organismo TEXT,
  fecha_publicacion DATE,
  fuente_oficial TEXT,
  estado_vigencia TEXT NOT NULL DEFAULT 'vigente' CHECK (estado_vigencia IN ('vigente', 'derogado', 'modificado', 'desconocido')),
  fecha_actualizacion TIMESTAMPTZ DEFAULT now(),
  hash_contenido TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_norms_numero ON legal_norms(numero_norma);
CREATE INDEX IF NOT EXISTS idx_legal_norms_titulo ON legal_norms(titulo);
CREATE INDEX IF NOT EXISTS idx_legal_norms_estado ON legal_norms(estado_vigencia);
CREATE UNIQUE INDEX IF NOT EXISTS idx_legal_norms_numero_tipo ON legal_norms(tipo_norma, numero_norma);

-- ── Tabla: legal_articles ───────────────────────────────────────────────────
-- Artículos de normas con embeddings para búsqueda semántica.
CREATE TABLE IF NOT EXISTS legal_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  norma_id UUID NOT NULL REFERENCES legal_norms(id) ON DELETE CASCADE,
  numero_articulo TEXT NOT NULL,
  inciso TEXT,
  texto TEXT NOT NULL,
  materia TEXT,
  submateria TEXT,
  fecha_inicio_vigencia DATE,
  fecha_fin_vigencia DATE,
  url_oficial TEXT,
  embedding vector(1536), -- Dimensiones del modelo de embeddings (ajustar según proveedor)
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('spanish', coalesce(numero_articulo, '') || ' ' || coalesce(texto, ''))
  ) STORED,
  hash_contenido TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_articles_norma ON legal_articles(norma_id);
CREATE INDEX IF NOT EXISTS idx_legal_articles_numero ON legal_articles(numero_articulo);
CREATE INDEX IF NOT EXISTS idx_legal_articles_materia ON legal_articles(materia);
CREATE INDEX IF NOT EXISTS idx_legal_articles_search_vector ON legal_articles USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS idx_legal_articles_embedding ON legal_articles USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE UNIQUE INDEX IF NOT EXISTS idx_legal_articles_norma_numero ON legal_articles(norma_id, numero_articulo, inciso);

-- ── Tabla: legal_cases ──────────────────────────────────────────────────────
-- Casos jurídicos (sentencias, fallos, expedientes).
CREATE TABLE IF NOT EXISTS legal_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tribunal TEXT NOT NULL,
  rol TEXT NOT NULL,
  fecha_sentencia DATE,
  materia TEXT,
  submateria TEXT,
  hechos TEXT,
  fundamentos TEXT,
  decision TEXT,
  normas_citadas TEXT[], -- array de identificadores de normas
  fuente_oficial TEXT,
  texto_completo TEXT,
  hash_contenido TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_cases_rol ON legal_cases(rol);
CREATE INDEX IF NOT EXISTS idx_legal_cases_materia ON legal_cases(materia);
CREATE INDEX IF NOT EXISTS idx_legal_cases_tribunal ON legal_cases(tribunal);
CREATE INDEX IF NOT EXISTS idx_legal_cases_fecha ON legal_cases(fecha_sentencia);
CREATE UNIQUE INDEX IF NOT EXISTS idx_legal_cases_rol_tribunal ON legal_cases(rol, tribunal);

-- ── Tabla: legal_case_chunks ────────────────────────────────────────────────
-- Fragmentos de casos para búsqueda semántica (fundamentos, hechos, decisión).
CREATE TABLE IF NOT EXISTS legal_case_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES legal_cases(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  tipo_fragmento TEXT NOT NULL CHECK (tipo_fragmento IN ('hechos', 'fundamentos', 'decision', 'normas_citadas')),
  embedding vector(1536),
  search_vector tsvector GENERATED ALWAYS AS (
    to_tsvector('spanish', coalesce(texto, ''))
  ) STORED,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_case_chunks_case ON legal_case_chunks(case_id);
CREATE INDEX IF NOT EXISTS idx_legal_case_chunks_tipo ON legal_case_chunks(tipo_fragmento);
CREATE INDEX IF NOT EXISTS idx_legal_case_chunks_search_vector ON legal_case_chunks USING GIN(search_vector);
CREATE INDEX IF NOT EXISTS idx_legal_case_chunks_embedding ON legal_case_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ── Tabla: legal_evaluaciones ───────────────────────────────────────────────
-- Resultados de evaluaciones jurídicas (línea base y seguimiento).
CREATE TABLE IF NOT EXISTS legal_evaluaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_motor TEXT NOT NULL,
  caso_evaluado TEXT NOT NULL,
  resultado TEXT NOT NULL CHECK (resultado IN ('correcto', 'parcial', 'incorrecto')),
  normas_esperadas TEXT[],
  normas_recuperadas TEXT[],
  citas_invalidas INTEGER DEFAULT 0,
  latencia_ms INTEGER,
  tokens_entrada INTEGER,
  tokens_salida INTEGER,
  costo_usd NUMERIC(10, 6),
  fecha TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_legal_evaluaciones_version ON legal_evaluaciones(version_motor);
CREATE INDEX IF NOT EXISTS idx_legal_evaluaciones_resultado ON legal_evaluaciones(resultado);
CREATE INDEX IF NOT EXISTS idx_legal_evaluaciones_fecha ON legal_evaluaciones(fecha);

-- ── Tabla: cache_norms ──────────────────────────────────────────────────────
-- Caché persistente de normas públicas recuperadas de BCN.
CREATE TABLE IF NOT EXISTS cache_norms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identificador TEXT NOT NULL UNIQUE,
  nombre_norma TEXT NOT NULL,
  id_norma_bcn INTEGER,
  articulos JSONB DEFAULT '[]',
  fecha_consulta TIMESTAMPTZ DEFAULT now(),
  version_norma TEXT,
  estado_vigencia TEXT,
  hash_contenido TEXT,
  fuente_oficial TEXT,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cache_norms_identificador ON cache_norms(identificador);
CREATE INDEX IF NOT EXISTS idx_cache_norms_expires ON cache_norms(expires_at);

-- ── Tabla: cache_embeddings ─────────────────────────────────────────────────
-- Caché de embeddings para evitar recomputar.
CREATE TABLE IF NOT EXISTS cache_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  texto_hash TEXT NOT NULL UNIQUE,
  modelo_embedding TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cache_embeddings_hash ON cache_embeddings(texto_hash);

-- ── Función de actualización de updated_at ──────────────────────────────────
CREATE OR REPLACE FUNCTION actualizar_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_legal_norms_updated_at
  BEFORE UPDATE ON legal_norms FOR EACH ROW
  EXECUTE FUNCTION actualizar_updated_at();

CREATE TRIGGER trigger_legal_articles_updated_at
  BEFORE UPDATE ON legal_articles FOR EACH ROW
  EXECUTE FUNCTION actualizar_updated_at();

CREATE TRIGGER trigger_legal_cases_updated_at
  BEFORE UPDATE ON legal_cases FOR EACH ROW
  EXECUTE FUNCTION actualizar_updated_at();

-- ── Comentarios de tablas ───────────────────────────────────────────────────
COMMENT ON TABLE legal_norms IS 'Normas legales recuperadas de BCN LeyChile';
COMMENT ON TABLE legal_articles IS 'Artículos de normas con embeddings para búsqueda semántica';
COMMENT ON TABLE legal_cases IS 'Casos jurídicos y sentencias';
COMMENT ON TABLE legal_case_chunks IS 'Fragmentos de casos para búsqueda semántica';
COMMENT ON TABLE legal_evaluaciones IS 'Resultados de evaluaciones del motor jurídico';
COMMENT ON TABLE cache_norms IS 'Caché persistente de normas públicas de BCN';
COMMENT ON TABLE cache_embeddings IS 'Caché de embeddings generados';
