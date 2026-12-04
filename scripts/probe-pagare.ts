// probe-pagare.ts — Fase I.4: verificación END-TO-END de la demanda real del
// pagaré (ejecutivo) contra local o prod. Asserts de las correcciones Fase I.4:
//   1. plazoWidget en /api/analyze → tramite civil-ejecutivo-excepciones (widget sincronizado)
//   2. Pie BCN SIN fecha 2222-02-02 (fechaConsultaBCN = hoy) y SIN Ley 20.720
//      (semilla solo pre-pase; el pagaré no invoca quiebra/insolvencia)
//   3. Premium: sección jurisprudencia SIN fichas-basura (CASO DE TRATARSE,
//      "B) pago...", Sociedad Conyugal) — solo fichas sustantivas
//   4. Semáforo/plazos: 8 días hábiles (Art. 459/462), no "4 a 8"
// Uso: npx tsx scripts/probe-pagare.ts [base]
import "dotenv/config";

const BASE = process.argv[2] || "http://localhost:3000";
const ADMIN_CODE = process.env.ADMIN_UNLOCK_CODE || "4321";

const DEMANDA = `Demanda Ejecutiva de Cobro de Pagaré
EN LO PRINCIPAL: Demanda ejecutiva y mandamiento de ejecución y embargo; OTROSI 1°: Acompaña documento con citación; OTROSI 2°: Personería; OTROSI 3°: Patrocinio y poder.
S. J. L. EN LO CIVIL DE SANTIAGO
Que, viniendo en conocimiento de las atribuciones de este Tribunal, solicito se tenga por interpuesta demanda ejecutiva en contra de DON [Nombre del Demandado], en atención a los antecedentes que expongo:
I. LOS HECHOS
Con fecha 15 de mayo de 2025, el demandado suscribió a favor de mi representada un pagaré a la orden por la cantidad total de $15.500.000. En virtud de dicho instrumento, la deudora se obligó a pagar la suma adeudada mediante 12 cuotas mensuales, iguales y sucesivas de $1.291.666 cada una, venciendo la primera el 15 de junio de 2025. Se estableció expresamente que la falta de pago puntual de cualquiera de las cuotas daría derecho al acreedor a considerar vencida la totalidad de la deuda y exigir de inmediato el pago del capital adeudado, más los intereses convencionales pactados del 1,8% mensual y los intereses penales vigentes a contar de la fecha de la mora. La parte demandada incurrió en mora al no pagar la cuota N° 4 correspondiente al 15 de septiembre de 2025, ni ninguna de las posteriores. Por tanto, mi representada viene en hacer efectiva la cláusula de aceleración pactada, exigiendo el saldo adeudado de $11.625.000 por concepto de capital residual.
II. EL DERECHO
Los artículos 1437, 1545 y 1551 del Código Civil. Los artículos 434 N° 4, 437, 438 y 443 del Código de Procedimiento Civil, habida cuenta de que la obligación es líquida, actualmente exigible y la acción ejecutiva no se encuentra prescrita. La Ley N° 18.092 sobre Letras de Cambio y Pagarés, específicamente en sus artículos 102 a 107.
POR TANTO, ROGAMOS A US.: tener por interpuesta demanda ejecutiva, admitirla a tramitación y despachar mandamiento de ejecución y embargo por la suma de $11.625.000 por concepto de capital, más intereses convencionales, penales y costas, ordenando se le requiera de pago y, a falta de este, se proceda al embargo de bienes suficientes de su propiedad.`;

const fallos: string[] = [];
const check = (ok: boolean, msg: string, detalle?: string) => {
  console.log(`  ${ok ? "✅" : "❌"} ${msg}${detalle ? ` — ${detalle}` : ""}`);
  if (!ok) fallos.push(msg);
};

console.log(`\n=== PROBE PAGARÉ (Fase I.4) contra ${BASE} ===\n`);

// ── 1. GRATUITO con la demanda + postura demandado ─────────────────────────
const relato = `${DEMANDA}\n\nMe notificaron esta demanda a mí (soy el demandado). ¿Cómo me defiendo?`;
const r1 = await fetch(`${BASE}/api/analyze`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ userStory: relato, documentText: "", notificationDate: "", audience: "abogado" }),
});
console.log("── 1. GRATUITO ──");
if (!r1.ok) { check(false, `HTTP ${r1.status}`, (await r1.text()).slice(0, 150)); }
else {
  const d = await r1.json();
  const a: string = d.analysis || "";
  check(d.materiaSlug === "civil", "materia civil", `obtuvo ${d.materiaSlug}`);
  check(d.plazoWidget?.tipo === "tramite" && d.plazoWidget?.tramiteId === "civil-ejecutivo-excepciones",
    "plazoWidget → tramite civil-ejecutivo-excepciones", JSON.stringify(d.plazoWidget)?.slice(0, 120));
  check(!/2222-02-02/.test(a), "pie SIN fecha corrupta 2222-02-02");
  const hoy = new Date().toISOString().slice(0, 10);
  check(a.includes(hoy), `pie con fecha de consulta real (${hoy})`);
  check(!/Ley 20\.720|reorganizaci[oó]n y liquidaci[oó]n/i.test(a), "SIN Ley 20.720 (quiebra) en un cobro de pagaré puro");
  check(/8 d[ií]as h[aá]biles|ocho d[ií]as/.test(a), "semáforo/plazo dice 8 días hábiles");
  check(!/4 a 8 d[ií]as/.test(a), "SIN el rango falso '4 a 8 días'");
}

// ── 2. PREMIUM vía admin-unlock ─────────────────────────────────────────────
console.log("\n── 2. PREMIUM ──");
const unlockRes = await fetch(`${BASE}/api/payment/admin-unlock`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ code: ADMIN_CODE }),
});
const unlockData = await unlockRes.json().catch(() => null);
if (!unlockRes.ok || !unlockData?.orderId) {
  check(false, "admin-unlock (¿ADMIN_UNLOCK_CODE en el server?)", `${unlockRes.status}`);
} else {
  const r2 = await fetch(`${BASE}/api/premium-report`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId: unlockData.orderId, userStory: relato, documentText: "", notificationDate: "", area: null }),
  });
  if (!r2.ok) { check(false, `HTTP ${r2.status}`, (await r2.text()).slice(0, 150)); }
  else {
    const d = await r2.json();
    const rep: string = d.report || "";
    check(rep.length > 2000, "informe premium con contenido", `${rep.length} chars`);
    check(d.materia === "Civil" || d.materiaSlug === "civil", "materia premium civil");
    check(!/caso de tratarse de una persona jur[ií]dica/i.test(rep), "SIN ficha-basura 'CASO DE TRATARSE...'");
    check(!/^\s*b\)\s*pago por consignaci/i.test(rep) && !/\nB\) pago por consignaci/.test(rep), "SIN ficha-basura 'B) pago por consignación'");
    check(!/sociedad conyugal/i.test(rep), "SIN ficha 'Sociedad Conyugal'");
    const bcnCitados: string[] = (d.bcn?.citados || []).map((c: any) => `${c.nombreNorma} ${c.articulo}`);
    check(!bcnCitados.some((s) => /20\.720/i.test(s)), "BCN citados SIN Ley 20.720", bcnCitados.slice(0, 6).join(" | "));
    check(bcnCitados.some((s) => /18\.092/i.test(s)), "BCN citados INCLUYE Ley 18.092 (pagaré)", bcnCitados.filter((s) => /18\.092/.test(s)).join(" | ") || "no encontrada");
    check(!/2222-02-02/.test(rep), "premium SIN fecha 2222");
    check(!/tribunal constitucional/i.test(rep), "SIN casos del Tribunal Constitucional");
    const m8 = /8 d[ií]as h[aá]biles/.test(rep);
    check(m8, "premium menciona plazo de 8 días hábiles");
    // Trazabilidad de las fichas: buscar fragmentos-basura conocidos del corpus
    const fragmentos = ["En cuanto al fondo", "Reconocimiento legal y noción", "La secuencia es"];
    const malas = fragmentos.filter((f) => rep.includes(f));
    check(malas.length === 0, "SIN títulos-fragmento de sentencia como fichas", malas.join(", "));
  }
}

console.log("\n=== RESULTADO ===");
if (fallos.length) { console.error(`❌ ${fallos.length} fallo(s):\n- ${fallos.join("\n- ")}`); process.exit(1); }
console.log("✅ PAGARÉ FASE I.4 OK");
