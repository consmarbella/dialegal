// evaluacion-ciega-v3.ts — Script de evaluación jurídica ciega v3.
//
// Ejecuta los casos de referencia contra el endpoint /api/analyze y compara
// los resultados con las normas esperadas. Genera un informe de línea base
// medible para el motor jurídico reconstruido.
//
// Uso:
//   BASE_URL=https://legalhelp.cl npx tsx scripts/evaluacion-ciega-v3.ts
//
// Requiere que el despliegue esté accesible y que las variables de entorno
// del servidor estén configuradas (OPENROUTER_API_KEY, BCN_API_KEY, etc.).

import fs from "fs";
import path from "path";

const BASE_URL = process.env.BASE_URL || "https://legalhelp.cl";
const CASOS_PATH = path.join(
  process.cwd(),
  "evaluation",
  "evaluacion-ciega-v2",
  "casos-referencia.json"
);
const OUT_DIR = path.join(process.cwd(), "evaluation", "evaluacion-ciega-v3");

interface CasoRef {
  id: string;
  areaEsperada: string;
  normasEsperadas: string[];
  relato: string;
}

interface ResultadoCaso {
  id: string;
  areaEsperada: string;
  areaObtenida: string | null;
  areaCorrecta: boolean;
  normasEsperadas: number;
  normasCitadas: number;
  normasCorrectas: number;
  normasIncorrectas: number;
  evaluacion: "correcto" | "parcial" | "incorrecto";
  tieneVerificar: boolean;
  analisisLargo: number;
  nivelIncertidumbre: string | null;
  fuentesOficiales: number;
  error?: string;
}

function normaNorm(n: string): string {
  return n.toLowerCase().replace(/art\.?\s*/g, "").replace(/\s+/g, " ").trim();
}

function normaCompat(e: string, c: string): boolean {
  const cuerpoE = e.match(/(código|ley|dfl)\s+(?:del\s+)?([a-zá-ú]+|\d[\d.]+)/i);
  const cuerpoC = c.match(/(código|ley|dfl)\s+(?:del\s+)?([a-zá-ú]+|\d[\d.]+)/i);
  if (cuerpoE && cuerpoC) {
    const ce = cuerpoE[2].toLowerCase();
    const cc = cuerpoC[2].toLowerCase();
    return ce === cc || ce.includes(cc) || cc.includes(ce);
  }
  return false;
}

async function evaluarCaso(caso: CasoRef): Promise<ResultadoCaso> {
  try {
    const res = await fetch(`${BASE_URL}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userStory: caso.relato,
        documentText: "",
        area: null,
        notificationDate: "",
        audience: "abogado",
      }),
    });

    if (!res.ok) {
      return {
        id: caso.id,
        areaEsperada: caso.areaEsperada,
        areaObtenida: null,
        areaCorrecta: false,
        normasEsperadas: caso.normasEsperadas.length,
        normasCitadas: 0,
        normasCorrectas: 0,
        normasIncorrectas: 0,
        evaluacion: "incorrecto",
        tieneVerificar: false,
        analisisLargo: 0,
        nivelIncertidumbre: null,
        fuentesOficiales: 0,
        error: `HTTP ${res.status}`,
      };
    }

    const data = await res.json();
    const analisis: string = data.analysis || "";
    const materiaObtenida: string | null = data.materiaSlug ?? null;
    const nivelIncertidumbre: string | null = data.pipeline?.nivelIncertidumbre ?? null;
    const fuentesOficiales: number = data.pipeline?.fuentesOficiales?.length ?? 0;

    // Extraer normas citadas del análisis
    const normasCitadas: string[] = [];
    const patrones = [
      /(?:código|ley|dfl)\s+(?:del\s+)?([a-zá-ú]+|(?:\d[\d.]*))\s*(?:art(?:\.|ículo)?\s*(\d+[°º]?[a-z]?))/gi,
      /art(?:\.|ículo)?\s*(\d+[°º]?[a-z]?)\s*(?:del|de la|de)\s*(?:código|ley)\s+(?:del\s+)?([a-zá-ú]+|(?:\d[\d.]*))/gi,
    ];
    for (const re of patrones) {
      let m: RegExpExecArray | null;
      re.lastIndex = 0;
      while ((m = re.exec(analisis)) !== null) {
        const cita =
          patrones.indexOf(re) === 0
            ? `${m[1]} Art. ${m[2] || ""}`
            : `${m[2]} Art. ${m[1] || ""}`;
        if (!normasCitadas.includes(cita)) normasCitadas.push(cita);
      }
    }

    // Evaluar normas correctas
    let correctas = 0;
    let incorrectas = 0;
    const citadasNorm = normasCitadas.map((c) => normaNorm(c));

    for (const esperada of caso.normasEsperadas) {
      const e = normaNorm(esperada);
      let ok = false;
      for (const c of citadasNorm) {
        if (c.includes(e) || e.includes(c) || normaCompat(e, c)) {
          ok = true;
          break;
        }
      }
      if (ok) correctas++;
    }

    for (const citada of normasCitadas) {
      const c = normaNorm(citada);
      let ok = false;
      for (const esperada of caso.normasEsperadas) {
        const e = normaNorm(esperada);
        if (c.includes(e) || e.includes(c) || normaCompat(e, c)) {
          ok = true;
          break;
        }
      }
      if (!ok) incorrectas++;
    }

    let evaluacion: "correcto" | "parcial" | "incorrecto";
    if (correctas === caso.normasEsperadas.length) {
      evaluacion = "correcto";
    } else if (correctas + (normasCitadas.length - incorrectas) >= Math.ceil(caso.normasEsperadas.length * 0.5)) {
      evaluacion = "parcial";
    } else {
      evaluacion = "incorrecto";
    }

    const areaCorrecta =
      caso.areaEsperada === "transito"
        ? materiaObtenida === "transito" || materiaObtenida === "administrativo"
        : materiaObtenida === caso.areaEsperada;

    const tieneVerificar = analisis.includes("[VERIFICAR") || analisis.includes("[SIN COBERTURA");

    return {
      id: caso.id,
      areaEsperada: caso.areaEsperada,
      areaObtenida: materiaObtenida,
      areaCorrecta,
      normasEsperadas: caso.normasEsperadas.length,
      normasCitadas: normasCitadas.length,
      normasCorrectas: correctas,
      normasIncorrectas: incorrectas,
      evaluacion,
      tieneVerificar,
      analisisLargo: analisis.length,
      nivelIncertidumbre,
      fuentesOficiales,
    };
  } catch (e: any) {
    return {
      id: caso.id,
      areaEsperada: caso.areaEsperada,
      areaObtenida: null,
      areaCorrecta: false,
      normasEsperadas: caso.normasEsperadas.length,
      normasCitadas: 0,
      normasCorrectas: 0,
      normasIncorrectas: 0,
      evaluacion: "incorrecto",
      tieneVerificar: false,
      analisisLargo: 0,
      nivelIncertidumbre: null,
      fuentesOficiales: 0,
      error: e.message?.slice(0, 200),
    };
  }
}

async function main(): Promise<void> {
  console.log(`=== EVALUACIÓN CIEGA v3 ===`);
  console.log(`BASE_URL: ${BASE_URL}`);
  console.log("");

  const casos: CasoRef[] = JSON.parse(fs.readFileSync(CASOS_PATH, "utf-8"));
  console.log(`Casos a evaluar: ${casos.length}\n`);

  const resultados: ResultadoCaso[] = [];

  for (let i = 0; i < casos.length; i++) {
    const caso = casos[i];
    console.log(`[${i + 1}/${casos.length}] Evaluando ${caso.id}...`);
    const r = await evaluarCaso(caso);
    resultados.push(r);

    const status = r.areaCorrecta ? "✅" : "❌";
    const evalStatus =
      r.evaluacion === "correcto"
        ? "✅"
        : r.evaluacion === "parcial"
          ? "⚠️"
          : "❌";
    console.log(
      `   Área: ${status} ${r.areaObtenida || "?"} (esperada: ${r.areaEsperada}) | ` +
      `Normas: ${evalStatus} ${r.normasCorrectas}/${r.normasEsperadas} correctas | ` +
      `Incertidumbre: ${r.nivelIncertidumbre ?? "N/A"} | ` +
      `Fuentes oficiales: ${r.fuentesOficiales}`
    );
    if (r.error) console.log(`   Error: ${r.error}`);
  }

  // Resumen
  const total = resultados.length;
  const correctos = resultados.filter((r) => r.evaluacion === "correcto").length;
  const parciales = resultados.filter((r) => r.evaluacion === "parcial").length;
  const incorrectos = resultados.filter((r) => r.evaluacion === "incorrecto").length;
  const areaCorrectas = resultados.filter((r) => r.areaCorrecta).length;
  const totalNormasEsperadas = resultados.reduce((a, b) => a + b.normasEsperadas, 0);
  const totalNormasCorrectas = resultados.reduce((a, b) => a + b.normasCorrectas, 0);
  const totalNormasCitadas = resultados.reduce((a, b) => a + b.normasCitadas, 0);
  const totalFuentesOficiales = resultados.reduce((a, b) => a + b.fuentesOficiales, 0);
  const conVerificar = resultados.filter((r) => r.tieneVerificar).length;

  const resumen = {
    fecha: new Date().toISOString(),
    baseUrl: BASE_URL,
    totalCasos: total,
    correctos,
    parciales,
    incorrectos,
    areaCorrectas,
    precisionArea: total > 0 ? Math.round((areaCorrectas / total) * 100) : 0,
    precisionNormas: totalNormasEsperadas > 0 ? Math.round((totalNormasCorrectas / totalNormasEsperadas) * 100) : 0,
    totalNormasEsperadas,
    totalNormasCorrectas,
    totalNormasCitadas,
    totalFuentesOficiales,
    conVerificar,
    resultados,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "resultados.json"), JSON.stringify(resultados, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, "resumen.json"), JSON.stringify(resumen, null, 2));

  console.log("\n" + "=".repeat(60));
  console.log("📊 RESUMEN DE EVALUACIÓN CIEGA v3");
  console.log("=".repeat(60));
  console.log(`Total casos: ${total}`);
  console.log(`Correctos: ${correctos} (${Math.round((correctos / total) * 100)}%)`);
  console.log(`Parciales: ${parciales}`);
  console.log(`Incorrectos: ${incorrectos}`);
  console.log(`Área correcta: ${areaCorrectas}/${total} (${Math.round((areaCorrectas / total) * 100)}%)`);
  console.log(`Normas correctas: ${totalNormasCorrectas}/${totalNormasEsperadas} (${Math.round((totalNormasCorrectas / totalNormasEsperadas) * 100)}%)`);
  console.log(`Normas citadas: ${totalNormasCitadas}`);
  console.log(`Fuentes oficiales recuperadas: ${totalFuentesOficiales}`);
  console.log(`Con [VERIFICAR]: ${conVerificar}`);
  console.log("");
  console.log(`Resultados guardados en: ${OUT_DIR}/`);
}

main().catch((e) => {
  console.error("Error fatal:", e);
  process.exit(1);
});
