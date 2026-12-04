import assert from "node:assert/strict";
import { resolverMateriaSemantica } from "../src/server/materiaPolicy.js";
import type { MateriaLLM } from "../src/server/materiaLLM.js";

const caso = "Una empresa de mantenimiento firmó un contrato por $4.000.000. El contrato incluye una multa por atraso. El cliente no pagó la factura pese a que recibió el servicio. No se trata de una infracción de tránsito ni de una denuncia penal.";
const base: MateriaLLM = {
  slug: "civil", secundaria: null, confianza: 0.93,
  razones: "Controversia contractual por pago del servicio y cláusula penal.",
  evidencia: ["El cliente no pagó la factura pese a que recibió el servicio", "El contrato incluye una multa por atraso"],
};

const pruebas: Array<[string, () => void]> = [
  ["Caso ficticio contractual: civil, sin falsa materia secundaria", () => {
    const r = resolverMateriaSemantica(null, caso, base);
    assert.equal(r.slug, "civil");
    assert.equal(r.origen, "llm");
    assert.equal(r.materiaSecundaria, null);
    assert.equal(r.clasificacion.scores.length, 0);
    assert.ok(r.advertencia?.includes("El cliente no pagó la factura"));
  }],
  ["Materia declarada incorrecta: conflicto explícito", () => {
    const r = resolverMateriaSemantica("transito", caso, base);
    assert.equal(r.slug, "civil");
    assert.ok(r.conflicto);
  }],
  ["Rechaza evidencia inventada aun con confianza alta", () => {
    const r = resolverMateriaSemantica(null, caso, { ...base, confianza: 0.99, evidencia: ["El conductor fue multado en carretera"] });
    assert.equal(r.slug, null);
    assert.equal(r.origen, "indeterminada");
  }],
  ["Rechaza una salida que no cita antecedentes", () => {
    assert.equal(resolverMateriaSemantica(null, caso, { ...base, evidencia: [] }).slug, null);
  }],
  ["Abstención ante baja confianza", () => {
    assert.equal(resolverMateriaSemantica(null, caso, { ...base, confianza: 0.4 }).slug, null);
  }],
  ["Fallo del proveedor: no impone ni siquiera la materia declarada", () => {
    const r = resolverMateriaSemantica("transito", caso, null);
    assert.equal(r.slug, null);
    assert.ok(r.advertencia?.includes("no verificada"));
  }],
  ["No propaga materia secundaria igual a la principal", () => {
    assert.equal(resolverMateriaSemantica(null, caso, { ...base, secundaria: "civil" }).materiaSecundaria, null);
  }],
  ["Tolera espacios y Unicode equivalentes sin inventar texto", () => {
    const r = resolverMateriaSemantica(null, caso, { ...base, evidencia: ["El contrato  incluye una multa por atraso"] });
    assert.equal(r.slug, "civil");
  }],
];

for (const [nombre, ejecutar] of pruebas) {
  ejecutar();
  console.log("PASS " + nombre);
}
console.log(`${pruebas.length}/${pruebas.length} pruebas de política semántica (respuestas LLM simuladas).`);
