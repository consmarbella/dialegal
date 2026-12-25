// Prueba de integración opcional con Gemini real; utiliza exclusivamente datos ficticios.
import "dotenv/config";
import assert from "node:assert/strict";
import { GoogleGenAI } from "@google/genai";
import { decidirMateriaHibrida, usaMateriaLegacy } from "../src/server/materiaDecision.js";

async function main() {
  const raw = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
  const keys = raw.split(",").map(k => k.trim()).filter(Boolean);
  if (!keys.length) throw new Error("Configura GEMINI_API_KEY o GEMINI_API_KEYS en el entorno local.");
  if (usaMateriaLegacy()) throw new Error("Desactiva LEGAL_MATERIA_MODE=legacy para ejecutar esta prueba.");
  const clients = keys.map(apiKey => new GoogleGenAI({ apiKey }));
  const caso = "Una empresa de mantenimiento firmó un contrato por $4.000.000. El contrato incluye una multa por atraso. El cliente no pagó la factura pese a que recibió el servicio. No se trata de una infracción de tránsito ni de una denuncia penal.";
  const r = await decidirMateriaHibrida(null, caso, clients);
  assert.equal(r.slug, "civil", "Gemini debe identificar una controversia contractual civil");
  assert.equal(r.origen, "llm");
  assert.equal(r.materiaSecundaria, null);
  assert.equal(r.clasificacion.scores.length, 0);
  console.log(JSON.stringify({ materia: r.slug, origen: r.origen, secundaria: r.materiaSecundaria, advertencia: r.advertencia }, null, 2));
  console.log("PASS caso ficticio con proveedor real");
}

main().catch(err => { console.error(err instanceof Error ? err.message : "Error en prueba de integración"); process.exitCode = 1; });
