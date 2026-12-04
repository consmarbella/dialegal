// qa-plazo-widget.ts — Fase I.4: pruebas del derivador determinista de estados
// de plazos (plazoWidget.ts) sobre los casos reales del dueño. Expectativas
// fijadas ANTES de correr (no se ajustan después).
import { derivarPlazoWidget } from "../src/server/plazoWidget.js";

let ok = 0, fail = 0;
function chk(name: string, cond: boolean, data?: unknown) {
  if (cond) { ok++; console.log(`${ok + fail} ${name}: PASS`); }
  else { fail++; console.log(`${ok + fail} ${name}: FAIL ${JSON.stringify(data ?? "")}`); }
}

// A — pagaré real del dueño: demandado en juicio ejecutivo → 8 días hábiles.
const pagare = derivarPlazoWidget(
  "Me notificaron una demanda ejecutiva de cobro de pagaré. El pagaré era de $15.500.000 en 12 cuotas y dejé de pagar desde septiembre 2025, el banco activó la cláusula de aceleración y piden mandamiento de ejecución y embargo. ¿Cómo me defiendo?",
  "2026-11-11"
);
chk("A: pagaré demandado → tramite civil-ejecutivo-excepciones",
  pagare?.tipo === "tramite" && pagare.tramiteId === "civil-ejecutivo-excepciones" && pagare.fechaNotificacion === "2026-11-11", pagare);

// A coloquial — "me dejaron un papel de un juicio por un pagaré... me vengan a embargar".
const pagareColoquial = derivarPlazoWidget(
  "Oye, me dejaron un papel de un juicio por un pagaré que tenía con el banco. Me cobraron todo de golpe y me están pidiendo $11.625.000, además de pedir que me vengan a embargar las cosas. ¿De qué forma me puedo defender?",
  null
);
chk("A coloquial: papel de juicio por pagaré + embargar → tramite ejecutivo",
  pagareColoquial?.tipo === "tramite" && pagareColoquial.tramiteId === "civil-ejecutivo-excepciones", pagareColoquial);

// B — demanda de software real del dueño: él DEMANDA → sin plazo fatal.
const software = derivarPlazoWidget(
  "Mi consultora celebró un contrato de desarrollo de software con Technovation S.A. por $45.000.000. Dejaron de pagar dos hitos, clonaron el código y lanzaron un servicio competidor. Quiero interponer demanda en contra de ellos por indemnización de perjuicios.",
  null
);
chk("B: demandante (software) → sin_plazo con motivo",
  software?.tipo === "sin_plazo" && !!software.motivo, software);

// B coloquial — "me demandaron" NO aparece; el usuario pregunta por prescripción de tarjeta.
const tarjeta = derivarPlazoWidget(
  "Banco Santander me cobró una deuda de una tarjeta de crédito que no pago desde marzo de 2018. Me llegó una carta de abogados amenazando con demandarme. ¿Todavía pueden demandarme o ya pasó el tiempo?",
  null
);
chk("C: consulta prescripción tarjeta → prescripcion (límite, no trámite)",
  tarjeta?.tipo === "prescripcion" && !!tarjeta.motivo, tarjeta);

// D — relato vago sin emplazamiento ni procedimiento → null (selección manual).
const vago = derivarPlazoWidget(
  "Mi vecino pone música a todo volumen todas las noches y no sé qué hacer, he intentado hablarle pero nada.",
  null
);
chk("D: relato vago → null (nada auto-seleccionado)", vago === null, vago);

// A monitorio — requerimiento monitorio de arrendamiento.
const monitorio = derivarPlazoWidget(
  "Me notificaron un requerimiento de pago del juicio monitorio de arrendamiento por las rentas impagas del departamento. Me dieron término de pago y aviso de lanzamiento.",
  "2026-11-11"
);
chk("A: monitorio de arrendamiento → tramite civil-monitorio-arrendamiento",
  monitorio?.tipo === "tramite" && monitorio.tramiteId === "civil-monitorio-arrendamiento", monitorio);

// A laboral — despido.
const despido = derivarPlazoWidget(
  "Me despidieron el viernes pasado alegando necesidades de la empresa después de 5 años. No me pagaron la indemnización completa.",
  null
);
chk("A laboral: despido → tramite laboral-reclamacion-despido",
  despido?.tipo === "tramite" && despido.tramiteId === "laboral-reclamacion-despido", despido);

// Negativo: demandante ejecutivo (él cobra el pagaré) NO obtiene tramite de oposición.
const cobrador = derivarPlazoWidget(
  "Quiero demandar en contra de un deudor: tengo un pagaré impago y quiero interponer demanda ejecutiva de cobro con mandamiento de embargo.",
  null
);
chk("B: demandante ejecutivo → sin_plazo (NO hereda la oposición de 8 días)",
  cobrador?.tipo === "sin_plazo", cobrador);

console.log(`\nQA PLAZO WIDGET: ${ok} pass, ${fail} fail`);
if (fail > 0) process.exit(1);
