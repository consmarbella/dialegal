// eval-comparativa.ts — FASE 2: Comparación con/sin regex semánticas.
//
// Ejecuta los 16 casos de evaluación ciega v2 a través del clasificador de
// materia determinista en dos configuraciones:
//   A. Con regex semánticas completas (pipeline actual)
//   B. Sin regex semánticas (solo señales directas + contexto básico)
//
// Compara los resultados para medir el impacto de las regex semánticas en
// la precisión de clasificación y extracción de normas.

import fs from "fs";
import path from "path";
import { clasificarMateria, resolverMateria, MATERIAS, type SlugMateria, type ReglaContexto } from "../materias.js";

const CASOS_PATH = path.join(process.cwd(), "evaluation", "evaluacion-ciega-v2", "casos-referencia.json");
const OUT_DIR = path.join(process.cwd(), "evaluation", "eval-comparativa");

interface CasoRef {
  id: string;
  areaEsperada: string;
  normasEsperadas: string[];
  relato: string;
}

interface ResultadoCaso {
  id: string;
  areaEsperada: string;
  areaObtenidaConRegex: SlugMateria | null;
  areaObtenidaSinRegex: SlugMateria | null;
  areaCorrectaConRegex: boolean;
  areaCorrectaSinRegex: boolean;
  puntosConRegex: number;
  puntosSinRegex: number;
  margenConRegex: number;
  margenSinRegex: number;
  senalesConRegex: string[];
  senalesSinRegex: string[];
  coinciden: boolean;
}

/**
 * Clasifica materia desactivando reglas de contexto (regex semánticas).
 * Solo usa señales directas (senales[]) y anclas.
 */
function clasificarMateriaSinContexto(texto: string): ReturnType<typeof clasificarMateria> {
  // Backup y vaciado temporal de reglas de contexto por materia
  const contextoBackup: Array<{ cfg: typeof MATERIAS[SlugMateria]; bak: ReglaContexto[] }> = [];

  for (const slug of Object.keys(MATERIAS) as SlugMateria[]) {
    const cfg = MATERIAS[slug];
    contextoBackup.push({ cfg, bak: cfg.contexto });
    cfg.contexto = [];
  }

  try {
    const resultado = clasificarMateria(texto);
    return resultado;
  } finally {
    // Restaurar configuraciones originales
    for (const { cfg, bak } of contextoBackup) {
      cfg.contexto = bak;
    }
  }
}

/**
 * Ejecuta la comparación para un caso dado.
 */
function evaluarCaso(caso: CasoRef): ResultadoCaso {
  // Con regex semánticas (pipeline actual)
  const conRegex = clasificarMateria(caso.relato);
  const resueltoConRegex = resolverMateria(null, caso.relato, undefined);

  // Sin regex semánticas (sin reglas de contexto)
  const sinRegex = clasificarMateriaSinContexto(caso.relato);
  const resueltoSinRegex = resolverMateria(null, caso.relato, undefined);

  const areaCorrectaConRegex =
    caso.areaEsperada === "transito"
      ? resueltoConRegex.slug === "transito" || resueltoConRegex.slug === "administrativo"
      : resueltoConRegex.slug === caso.areaEsperada;

  const areaCorrectaSinRegex =
    caso.areaEsperada === "transito"
      ? resueltoSinRegex.slug === "transito" || resueltoSinRegex.slug === "administrativo"
      : resueltoSinRegex.slug === caso.areaEsperada;

  const puntosConRegex = conRegex.scores[0]?.puntos ?? 0;
  const puntosSinRegex = sinRegex.scores[0]?.puntos ?? 0;
  const margenConRegex = conRegex.margen;
  const margenSinRegex = sinRegex.margen;

  const senalesConRegex = conRegex.senales.map((s) => `${s.nombre} x${s.menciones}`);
  const senalesSinRegex = sinRegex.senales.map((s) => `${s.nombre} x${s.menciones}`);

  return {
    id: caso.id,
    areaEsperada: caso.areaEsperada,
    areaObtenidaConRegex: resueltoConRegex.slug,
    areaObtenidaSinRegex: resueltoSinRegex.slug,
    areaCorrectaConRegex,
    areaCorrectaSinRegex,
    puntosConRegex,
    puntosSinRegex,
    margenConRegex,
    margenSinRegex,
    senalesConRegex,
    senalesSinRegex,
    coinciden: resueltoConRegex.slug === resueltoSinRegex.slug,
  };
}

async function main() {
  const casos: CasoRef[] = JSON.parse(fs.readFileSync(CASOS_PATH, "utf-8"));

  console.log(`=== COMPARATIVA REGEX SEMÁNTICAS: ${casos.length} casos ===\n`);

  const resultados: ResultadoCaso[] = [];
  for (const caso of casos) {
    const r = evaluarCaso(caso);
    resultados.push(r);
    console.log(
      `[${r.id}] esperada=${r.areaEsperada} | conRegex=${r.areaObtenidaConRegex} (${r.areaCorrectaConRegex ? "✅" : "❌"}) | sinRegex=${r.areaObtenidaSinRegex} (${r.areaCorrectaSinRegex ? "✅" : "❌"}) | coinciden=${r.coinciden ? "✅" : "⚠️"} | puntos con=${r.puntosConRegex} sin=${r.puntosSinRegex}`
    );
  }

  // Métricas agregadas
  const total = resultados.length;
  const correctaConRegex = resultados.filter((r) => r.areaCorrectaConRegex).length;
  const correctaSinRegex = resultados.filter((r) => r.areaCorrectaSinRegex).length;
  const coinciden = resultados.filter((r) => r.coinciden).length;
  const promPuntosConRegex = resultados.reduce((a, b) => a + b.puntosConRegex, 0) / total;
  const promPuntosSinRegex = resultados.reduce((a, b) => a + b.puntosSinRegex, 0) / total;
  const promMargenConRegex = resultados.reduce((a, b) => a + b.margenConRegex, 0) / total;
  const promMargenSinRegex = resultados.reduce((a, b) => a + b.margenSinRegex, 0) / total;

  console.log("\n=== RESUMEN COMPARATIVA ===");
  console.log(`Total casos: ${total}`);
  console.log(`Área correcta con regex: ${correctaConRegex}/${total} (${((correctaConRegex / total) * 100).toFixed(1)}%)`);
  console.log(`Área correcta sin regex: ${correctaSinRegex}/${total} (${((correctaSinRegex / total) * 100).toFixed(1)}%)`);
  console.log(`Casos donde coinciden ambas: ${coinciden}/${total} (${((coinciden / total) * 100).toFixed(1)}%)`);
  console.log(`Puntos promedio con regex: ${promPuntosConRegex.toFixed(2)}`);
  console.log(`Puntos promedio sin regex: ${promPuntosSinRegex.toFixed(2)}`);
  console.log(`Margen promedio con regex: ${promMargenConRegex.toFixed(2)}`);
  console.log(`Margen promedio sin regex: ${promMargenSinRegex.toFixed(2)}`);

  // Casos donde difieren
  const difieren = resultados.filter((r) => !r.coinciden);
  if (difieren.length > 0) {
    console.log("\n=== CASOS DONDE DIFIEREN ===");
    for (const r of difieren) {
      console.log(
        `[${r.id}] ${r.areaEsperada}: conRegex=${r.areaObtenidaConRegex} (${r.puntosConRegex} pts, margen ${r.margenConRegex}) | sinRegex=${r.areaObtenidaSinRegex} (${r.puntosSinRegex} pts, margen ${r.margenSinRegex})`
      );
      console.log(`  Señales con: ${r.senalesConRegex.join(", ")}`);
      console.log(`  Señales sin: ${r.senalesSinRegex.join(", ")}`);
    }
  }

  // Guardar resultados
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, "resultados.json"),
    JSON.stringify(resultados, null, 2)
  );

  const resumen = {
    total,
    correctaConRegex,
    correctaSinRegex,
    coinciden,
    difieren: difieren.length,
    promPuntosConRegex,
    promPuntosSinRegex,
    promMargenConRegex,
    promMargenSinRegex,
    mejoraConRegex: correctaConRegex - correctaSinRegex,
  };
  fs.writeFileSync(
    path.join(OUT_DIR, "resumen.json"),
    JSON.stringify(resumen, null, 2)
  );

  console.log(`\nResultados guardados en ${OUT_DIR}/`);
  console.log(`Mejora con regex semánticas: +${resumen.mejoraConRegex} casos correctos`);
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
