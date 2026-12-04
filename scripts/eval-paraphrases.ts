// eval-paraphrases.ts — Fase I.4: corre la batería de paráfrasis CONGELADA
// (evaluation/fase-i4/paraphrases.json) contra el motor de materia.
//
// REGLAS ANTI-"HACER QUE CALCE" (fijadas antes de correr):
// 1. Este script NO genera ni edita paráfrasis: solo lee el JSON congelado.
// 2. Corre CADA paráfrasis en dos modos: HÍBRIDO real (con respaldo LLM, como
//    un cliente real) y DEGRADADO (sin LLM: lo que pasa cuando la cuota muere).
// 3. PASS requiere que la paráfrasis mantenga la materia esperada del caso
//    base (invarianza semántica). Un FAIL = sobreajuste del motor al
//    vocabulario original: se arregla el MOTOR, jamás la paráfrasis.
// 4. Resultados completos a evaluation/fase-i4/resultados-paraphrases.json.
//    Se reporta tal cual: no se ocultan fallos ni se re-corre para "mejorar".
//
// Uso: npx tsx scripts/eval-paraphrases.ts [--solo-degradado]
import "dotenv/config";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

const soloDegradado = process.argv.includes("--solo-degradado");
const raw = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
const clients = raw.split(",").map((k) => k.trim()).filter(Boolean).map((apiKey) => new GoogleGenAI({ apiKey }));

const { decidirMateriaHibrida } = await import("../src/server/materiaDecision.js");

interface Par { id: string; esperado: string; estilo: string; texto: string }
const pars: Par[] = JSON.parse(fs.readFileSync(path.join("evaluation", "fase-i4", "paraphrases.json"), "utf-8"));

interface Row { id: string; estilo: string; esperado: string; hibrido: string; origenHib: string; degradado: string; origenDeg: string; okHib: boolean; okDeg: boolean; secundaria: string | null }
const rows: Row[] = [];

console.log(`=== BATERÍA DE PARÁFRASIS (${pars.length}) — invarianza semántica ===\n`);
for (const p of pars) {
  const rDeg = await decidirMateriaHibrida(null, p.texto, undefined); // sin clients = determinista puro (degradado)
  let rHib = rDeg;
  let okHib: boolean;
  let origenHib: string;
  if (!soloDegradado) {
    rHib = await decidirMateriaHibrida(null, p.texto, clients.length ? clients : undefined);
    okHib = (rHib.slug ?? "indeterminada") === p.esperado;
    origenHib = rHib.origen;
  } else {
    okHib = false;
    origenHib = "(skip)";
  }
  const okDeg = (rDeg.slug ?? "indeterminada") === p.esperado;
  rows.push({
    id: p.id, estilo: p.estilo, esperado: p.esperado,
    hibrido: rHib.slug ?? "indeterminada", origenHib,
    degradado: rDeg.slug ?? "indeterminada", origenDeg: rDeg.origen,
    okHib: !soloDegradado && okHib, okDeg, secundaria: rHib.materiaSecundaria ?? null,
  });
  const flag = (b: boolean) => (b ? "✅" : "❌");
  console.log(`${flag(!soloDegradado && okHib)}H ${flag(okDeg)}D | ${p.id} [${p.estilo}] esperada=${p.esperado} | hib=${rHib.slug ?? "indeterminada"}(${origenHib}) deg=${rDeg.slug ?? "indeterminada"}(${rDeg.origen})${rHib.materiaSecundaria ? ` sec=${rHib.materiaSecundaria}` : ""}`);
}

const total = rows.length;
const okHibN = rows.filter((r) => r.okHib).length;
const okDegN = rows.filter((r) => r.okDeg).length;
const resumen = {
  total,
  hibrido: { ok: soloDegradado ? null : okHibN, fail: soloDegradado ? null : total - okHibN },
  degradado: { ok: okDegN, fail: total - okDegN },
  failHibrido: soloDegradado ? [] : rows.filter((r) => !r.okHib).map((r) => `${r.id}[${r.estilo}]: ${r.esperado}→${r.hibrido}`),
  failDegradado: rows.filter((r) => !r.okDeg).map((r) => `${r.id}[${r.estilo}]: ${r.esperado}→${r.degradado}`),
};
console.log(`\n=== RESUMEN ===`);
console.log(JSON.stringify({ total, hibridoOk: resumen.hibrido.ok, hibridoFail: resumen.hibrido.fail, degradadoOk: okDegN, degradadoFail: total - okDegN }, null, 2));
if (resumen.failDegradado.length) console.log("FAIL degradado:\n  " + resumen.failDegradado.join("\n  "));
if (!soloDegradado && resumen.failHibrido.length) console.log("FAIL híbrido:\n  " + resumen.failHibrido.join("\n  "));

fs.mkdirSync(path.join("evaluation", "fase-i4"), { recursive: true });
const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
fs.writeFileSync(path.join("evaluation", "fase-i4", `resultados-paraphrases-${stamp}.json`), JSON.stringify({ resumen, rows }, null, 2), "utf8");
console.log(`Guardado: evaluation/fase-i4/resultados-paraphrases-${stamp}.json`);

if (!soloDegradado && (total - okHibN) > 0) process.exit(1);
if ((total - okDegN) > 0) process.exit(2); // degradado con fallos: exit 2 (no bloquea deploy por diseño, se reporta)
