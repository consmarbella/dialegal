// evaluaciones.ts — Repositorio de evaluaciones jurídicas (legal_evaluaciones).
// Permite registrar resultados de evaluaciones para medir precisión del motor.

export interface EvaluacionJuridica {
  id: string;
  version_motor: string;
  caso_evaluado: string;
  resultado: "correcto" | "parcial" | "incorrecto";
  normas_esperadas: string[];
  normas_recuperadas: string[];
  citas_invalidas: number;
  latencia_ms: number;
  tokens_entrada: number;
  tokens_salida: number;
  costo_usd: number;
}

export async function registrarEvaluacion(evaluacion: Omit<EvaluacionJuridica, "id">): Promise<string> {
  const { query } = await import("../supabase.js");
  const res = await queryOne<{ id: string }>(
    `INSERT INTO legal_evaluaciones
       (version_motor, caso_evaluado, resultado, normas_esperadas, normas_recuperadas,
        citas_invalidas, latencia_ms, tokens_entrada, tokens_salida, costo_usd)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
    [evaluacion.version_motor, evaluacion.caso_evaluado, evaluacion.resultado,
     evaluacion.normas_esperadas, evaluacion.normas_recuperadas, evaluacion.citas_invalidas,
     evaluacion.latencia_ms, evaluacion.tokens_entrada, evaluacion.tokens_salida, evaluacion.costo_usd]
  );
  return res!.id;
}

export async function obtenerMetricasEvaluacion(versionMotor?: string): Promise<{
  total: number;
  correctos: number;
  parciales: number;
  incorrectos: number;
  precision: number;
  latenciaPromedio: number;
  costoTotal: number;
}> {
  const { query } = await import("../supabase.js");

  const where = versionMotor ? "WHERE version_motor = $1" : "";
  const params = versionMotor ? [versionMotor] : [];

  const rows = await query<{
    total: number;
    correctos: number;
    parciales: number;
    incorrectos: number;
    latenciaPromedio: number;
    costoTotal: number;
  }>(`
    SELECT
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE resultado = 'correcto') as correctos,
      COUNT(*) FILTER (WHERE resultado = 'parcial') as parciales,
      COUNT(*) FILTER (WHERE resultado = 'incorrecto') as incorrectos,
      AVG(latencia_ms)::numeric as latenciaPromedio,
      SUM(costo_usd) as costoTotal
    FROM legal_evaluaciones ${where}
  `, params);

  const r = rows[0];
  const total = Number(r?.total ?? 0);
  const correctos = Number(r?.correctos ?? 0);

  return {
    total,
    correctos,
    parciales: Number(r?.parciales ?? 0),
    incorrectos: Number(r?.incorrectos ?? 0),
    precision: total > 0 ? correctos / total : 0,
    latenciaPromedio: Number(r?.latenciaPromedio ?? 0),
    costoTotal: Number(r?.costoTotal ?? 0),
  };
}

async function queryOne<T = any>(sql: string, params: any[] = []): Promise<T | null> {
  const { query } = await import("../supabase.js");
  const rows = await query<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}
