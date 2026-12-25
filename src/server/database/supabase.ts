// supabase.ts — Cliente de base de datos PostgreSQL (Supabase / Vercel Postgres / Neon).
// Usa el driver `pg` existente en el proyecto. No crea proyectos de pago.
// Lee DATABASE_URL o POSTGRES_URL del entorno.

import { Pool } from "pg";

const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL;

if (!DATABASE_URL) {
  console.warn("[supabase] DATABASE_URL/POSTGRES_URL no configurada. Las operaciones de BD estarán deshabilitadas.");
}

let _pool: Pool | null = null;

export function getPool(): Pool | null {
  if (!_pool && DATABASE_URL) {
    _pool = new Pool({
      connectionString: DATABASE_URL,
      ssl: DATABASE_URL.includes("sslmode=") ? { rejectUnauthorized: false } : undefined,
      max: 10,
      connectionTimeoutMillis: 10000,
    });
    _pool.on("error", (err) => {
      console.error("[supabase] Error inesperado en el pool de BD:", err);
    });
  }
  return _pool;
}

export function closePool(): void {
  if (_pool) {
    _pool.end();
    _pool = null;
  }
}

export async function query<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const pool = getPool();
  if (!pool) {
    console.warn("[supabase] BD no disponible, consulta omitida:", sql.slice(0, 100));
    return [];
  }
  const res = await pool.query<T>(sql, params);
  return res.rows;
}

export async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function healthCheck(): Promise<boolean> {
  try {
    const res = await query<{ now: string }>("SELECT now() as now", []);
    return res.length > 0;
  } catch {
    return false;
  }
}
