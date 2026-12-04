// gen-paraphrases.ts — Fase I.4: genera la batería de paráfrasis ANTI-SOBREAJUSTE.
//
// METODOLOGÍA (fijada antes de correr, no se retoca después):
// 1. Los relatos base son los casos dorados existentes + los DOS casos reales
//    del dueño (pagaré ejecutivo y software/competencia desleal).
// 2. Las paráfrasis las genera Gemini con instrucción de CAMBIAR vocabulario y
//    registro (coloquial / formal-distinto / con errores) SIN cambiar hechos,
//    montos, fechas ni partes. NUNCA las escribe el autor del motor: si el
//    motor solo acierta con el vocabulario de su propia tabla, aquí se ve.
// 3. El resultado se congela en evaluation/fase-i4/paraphrases.json. El eval
//    (eval-paraphrases.ts) SOLO LEE ese archivo: no se regenera tras ver
//    resultados (regla anti-"hacer que calce").
//
// Uso: npx tsx scripts/gen-paraphrases.ts
import "dotenv/config";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

const raw = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
const clients = raw.split(",").map((k) => k.trim()).filter(Boolean).map((apiKey) => new GoogleGenAI({ apiKey }));
if (!clients.length) { console.error("sin GEMINI_API_KEYS"); process.exit(1); }

interface Base { id: string; esperado: string; relato: string }
const BASES: Base[] = [
  { id: "REAL-construccion", esperado: "civil", relato: `Con fecha 15 de marzo de 2025, celebró un contrato de ejecución de obra a suma alzada con la demandada para la construcción de una nave industrial y dependencias corporativas en la comuna de Lampa. El plazo de entrega se fijó en 180 días corridos, bajo apercibimiento de una multa contractual de 50 UF por cada día de atraso. La obra presentaba un avance real de apenas un 62%, abandonando la demandada los trabajos el 30 de septiembre de 2025. Peritajes técnicos posteriores constataron fallas estructurales graves en los radieres y techumbre derivados de la negligencia en la supervisión de los subcontratistas. Responsabilidad contractual: incumplimiento grave de los artículos 1545 y 1556 del Código Civil. Daño emergente $85.000.000 por reparaciones estructurales. Lucro cesante $42.000.000 por rentas de arrendamiento no percibidas. Multa contractual: 1.500 UF acumuladas.` },
  { id: "A001-subordinacion", esperado: "laboral", relato: `Contraté con una empresa de software para hacer consultoría independiente. Firmé una boleta de honorarios cada mes. Pero en la práctica llego todos los días de 9 a 6 a la oficina, uso su computador, me reporto a un jefe que me da instrucciones sobre qué desarrollar y me evalúa trimestralmente como a los demás empleados. Ahora me dijeron que no van a renovar el proyecto y me piden que entregue el equipo mañana. ¿Tengo algún derecho?` },
  { id: "A005-clausula-penal", esperado: "civil", relato: `Firmé un contrato de construcción con una constructora para una nave industrial de $200 millones. El contrato incluye una multa de 1500 UF por cada día de atraso en la entrega. La obra se atrasó 3 meses y ahora me exigen $135.000.000 solo en multas, más el resto del contrato. ¿La multa es proporcional al contrato o puedo pedir que la reduzcan?` },
  { id: "A007-prescripcion-tarjeta", esperado: "civil", relato: `Banco Santander me cobró una deuda de una tarjeta de crédito que no pago desde marzo de 2018. Me llegó una carta de abogados amenazando con demandarme. ¿Todavía pueden demandarme o ya pasó el tiempo?` },
  { id: "A013-multas-jpl", esperado: "transito", relato: `Me llegaron multas de tránsito acumuladas por más de $300.000 en el juzgado de policía local de mi comuna. Las debo desde 2023 y ahora me dicen que me van a suspender la licencia de conducir. ¿Hay alguna forma de prescribir o negociar estas multas?` },
  { id: "T2-multa-familia", esperado: "familia", relato: `El juez de familia me advirtió en la audiencia que si sigo atrasando la pensión de alimentos de mi hijo me puede aplicar una multa por cada mes de atraso, y que eso se acumula.` },
  { id: "T4-sueldo-inspeccion", esperado: "laboral", relato: `En la empresa no nos pagaron el sueldo de agosto completo. El jefe dijo en la reunión que si reclamamos a la Inspección del Trabajo nos va a despedir a todos de una vez. Son 22 trabajadores afectados.` },
  { id: "T6-desahucio-local", esperado: "civil", relato: `Arrendé un local comercial en Providencia y el inquilino lleva 6 meses sin pagar la renta. Le envié la carta de desahucio por correo certificado pero sigue ocupando el local con su negocio. Quiero que lo restituyan.` },
  { id: "PAGARE-ejecutivo", esperado: "civil", relato: `Me notificaron una demanda ejecutiva de cobro de pagaré. El pagaré era de $15.500.000 en 12 cuotas de $1.291.666 y dejé de pagar desde la cuota de septiembre 2025, así que el banco activó la cláusula de aceleración y me demanda por $11.625.000 más intereses del 1,8% mensual. Piden mandamiento de ejecución y embargo. ¿Cómo me defiendo?` },
  { id: "SOFTWARE-competencia", esperado: "civil", relato: `Mi consultora (SpA) celebró un contrato de desarrollo de software con Technovation S.A. por $45.000.000, con cláusulas de confidencialidad y prohibición de ingeniería inversa. Entregamos los códigos fuente, pero en agosto 2025 dejaron de pagar los dos últimos hitos ($15.000.000), clonaron el código desde los servidores de prueba, lanzaron un servicio competidor y rescindieron el contrato alegando retrasos técnicos. Demandamos por indemnización de perjuicios: daño emergente $19.500.000, lucro cesante $35.000.000, daño moral corporativo $10.000.000, invocando los artículos 1545, 1556 y 1558 del Código Civil y la ley de competencia desleal.` },
];

const ESTILOS = [
  { clave: "coloquial", instruccion: "Regitro COLOQUIAL chileno, primera persona, como alguien contándole a un amigo o a un abogado de la CAJ. Cambia el vocabulario jurídico por equivalente natural (p.ej. 'notificación'→'la carta que me llegó'/'el papel que me dejaron', 'demanda'→'me demandaron'/'el juicio', 'cláusula de aceleración'→'me cobran todo de golpe', 'mandamiento de embargo'→'que me vengan a embargar'). NO cambies hechos, montos, fechas, partes ni la situación jurídica de fondo. Nombres de personas/empresas iguales." },
  { clave: "formal-distinto", instruccion: "Registro FORMAL pero con vocabulario DISTINTO al original: reordena las oraciones, usa sinónimos administrativos distintos (p.ej. 'suscrito'→'quien suscribe', 'suma alzada' mantén porque es técnica, 'incumplimiento'→'inobservancia de las obligaciones pactadas'). NO cambies hechos, montos, fechas, partes ni la situación de fondo." },
  { clave: "ruido", instruccion: "Registro COLOQUIAL con RUIDO real de cliente: 2-3 errores de tipeo u ortografía comunes, una digresión breve ('no sé si importa pero...'), y algo de desorden en el orden de los hechos. NO cambies hechos, montos, fechas, partes ni la situación de fondo." },
];

async function generar(cliente: GoogleGenAI, base: Base): Promise<Array<{ id: string; esperado: string; estilo: string; texto: string }>> {
  const prompt = `Relato original (caso legal chileno):
"""
${base.relato}
"""
Tarea: reescribe este relato en TRES versiones, una por cada estilo indicado abajo. Reglas inviolables:
- Mantén EXACTAMENTE los mismos hechos, montos, fechas, partes y situación jurídica de fondo.
- Cambia vocabulario y construcción de frases al máximo posible sin perder el sentido.
- Si el original usa tecnicismos, reemplázalos por lenguaje natural de persona común SALVO cuando el estilo lo indique.
- No inventes hechos nuevos, no elimines hechos existentes.
Estilos:
${ESTILOS.map((e) => `- ${e.clave}: ${e.instruccion}`).join("\n")}
Responde SOLO con JSON: {"variantes":[{"estilo":"coloquial","texto":"..."},{"estilo":"formal-distinto","texto":"..."},{"estilo":"ruido","texto":"..."}]}`;
  const r = await cliente.models.generateContent({
    model: "gemini-3.6-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "object",
        properties: {
          variantes: {
            type: "array",
            items: {
              type: "object",
              properties: { estilo: { type: "string" }, texto: { type: "string" } },
              required: ["estilo", "texto"],
            },
          },
        },
        required: ["variantes"],
      },
      temperature: 0.9,
    },
  });
  const txt = r.text || "";
  const j = JSON.parse(txt);
  return (j.variantes || []).map((v: any) => ({ id: base.id, esperado: base.esperado, estilo: String(v.estilo || "?"), texto: String(v.texto || "").trim() })).filter((v: any) => v.texto.length > 60);
}

async function main() {
  const out: Array<{ id: string; esperado: string; estilo: string; texto: string }> = [];
  let ultimoCliente = 0;
  for (const base of BASES) {
    let ok = false;
    for (let intento = 0; !ok && intento < clients.length; intento++) {
      const c = clients[(ultimoCliente + intento) % clients.length];
      try {
        const vars = await generar(c, base);
        if (vars.length >= 2) {
          out.push(...vars);
          ultimoCliente = (ultimoCliente + intento) % clients.length;
          ok = true;
          console.log(`✅ ${base.id}: ${vars.length} variantes`);
        } else { console.log(`⚠️ ${base.id}: respuesta insuficiente (cliente ${intento})`); }
      } catch (e: any) {
        console.log(`⚠️ ${base.id} cliente ${intento}: ${String(e?.message || e).slice(0, 120)}`);
      }
    }
    if (!ok) console.error(`❌ ${base.id}: SIN variantes`);
  }
  const dir = path.join("evaluation", "fase-i4");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "paraphrases.json"), JSON.stringify(out, null, 2), "utf8");
  console.log(`\nCongeladas ${out.length} paráfrasis de ${BASES.length} casos en evaluation/fase-i4/paraphrases.json`);
  if (out.length < BASES.length * 2) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); });
