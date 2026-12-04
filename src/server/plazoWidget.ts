// plazoWidget.ts — Fase I.4: derivación DETERMINISTA del estado de plazos del
// caso, para que la Calculadora de Plazos herede el procedimiento real en vez
// de defaultear a "Contestación Ordinaria 18 días" siempre.
//
// ESTADOS (decisión del dueño, 2026-11-11):
//   A. tramite      — hay emplazamiento/plazo fatal para la posición del
//                     usuario (p. ej. demandado en juicio ejecutivo → 8 días
//                     hábiles, Art. 459/462 CPC). El widget selecciona ese
//                     trámite y muestra la cuenta.
//   B. sin_plazo    — el usuario es la parte demandante / no hay emplazamiento
//                     para su posición. El widget NO muestra cuenta: decir lo
//                     contrario es urgencia fabricada.
//   C. prescripcion — el límite relevante es de prescripción (p. ej. acción
//                     cambiaria del pagaré, 1 año, Ley 18.092 Art. 98): es un
//                     LÍMITE de la acción, no un plazo para actuar hoy.
//   D. null         — nada detectable: el widget queda en selección manual,
//                     sin countdown ni banner de urgencia.
//
// Reglas: SOLO texto del caso (nunca texto generado por el modelo — lección de
// circularidad de la Fase I). Sin LLM. Detección por patrones de postura
// (demandado/demandante) + procedimiento.

export interface PlazoWidget {
  tipo: "tramite" | "sin_plazo" | "prescripcion";
  /** id de PROCEDURAL_PRESETS (frontend) — solo cuando tipo="tramite". */
  tramiteId?: string;
  /** etiqueta corta para mostrar sobre el widget. */
  etiqueta?: string;
  /** explicación honesta del estado (B/C) para mostrar al usuario. */
  motivo?: string;
  /** fecha de notificación si el usuario la declaró (prefill del widget). */
  fechaNotificacion?: string;
}

const RE_DEMANDADO =
  /me\s+(?:demandaron|demand[aá]\b|est[aá]n\s+demandando|notificaron|requirieron\s+de\s+pago|embargaron|citaron\s+a\s+declarar|dejar[oa]n\s+(?:un\s+)?(?:papel|documento|c[eé]dula|carta|aviso))|en\s+mi\s+contra|(?:c[oó]mo|de\s+qué\s+forma|de\s+que\s+forma)\s+me\s+(?:puedo\s+)?defend|defenderme|oposici[oó]n\s+de\s+excepciones|me\s+est[aa]n\s+cobrando\s+(?:por\s+)?(?:juicio|demanda)/i;

const RE_DEMANDANTE =
  /(?:quiero\s+|voy\s+a\s+|puedo\s+)?(?:interponer\s+)?demanda(?:r)?\s+(?:en\s+contra\s+de|contra)|vengo\s+en\s+demanda|present[ae]\s+demanda|demando\s+a|mi\s+demanda\s+(?:en\s+contra|contra)/i;

// OJO de orden: el monitorio comparte "requerimiento de pago" con el ejecutivo
// (art. 18-B Ley 18.101). En la derivación se evalúa MONITORIO primero.
const RE_EJECUTIVO =
  /demanda\s+ejecutiva|juicio\s+ejecutivo|mandamiento\s+de\s+ejecuci[oó]n|requerimiento\s+de\s+pago|t[ií]tulo\s+ejecutivo|cobro\s+de\s+pagar[eé]|cobranza\s+ejecutiva|juicio[^.]{0,30}pagar[eé]|\bembarg(?:o|ar|arme)\b/i;

const RE_MONITORIO =
  /monitorio|t[eé]rmino\s+de\s+pago|retiro\s+de\s+especies|desalojo|lanzamiento/i;

const RE_DESPIDO =
  /me\s+despidieron|me\s+despidi[oó]|despido\s+(?:injustificado|indebido|nulo)|me\s+echaron\s+del?\s+trabajo|me\s+fueron\s+a\s+despedir/i;

const RE_PRESCRIPCION =
  /prescri(?:bi[oó]|pci[oó]n|to|ta)|pas[oó]\s+el\s+(?:tiempo|plazo)|ya\s+no\s+me\s+pueden\s+cobrar/i;

const RE_DEUDA_LARGO = /pagar[eé]|letra\s+de\s+cambio|cheque|tarjeta\s+de\s+cr[eé]dito|\bdeuda\b/i;

/**
 * Deriva el estado de plazos. `caseText` = userStory + documentText (texto
 * del caso, nunca el informe generado). `notificationDate` = fecha declarada
 * por el usuario (ISO yyyy-mm-dd) si la hay.
 */
export function derivarPlazoWidget(caseText: string, notificationDate?: string | null): PlazoWidget | null {
  const t = (caseText || "").trim();
  if (t.length < 25) return null;
  const fecha = notificationDate && /^\d{4}-\d{2}-\d{2}$/.test(notificationDate) ? notificationDate : undefined;
  const esDemandado = RE_DEMANDADO.test(t);
  const esDemandante = !esDemandado && RE_DEMANDANTE.test(t);

  // A — demandado con procedimiento identificable: plazo fatal REAL.
  // OJO: monitorio ANTES que ejecutivo (comparten "requerimiento de pago").
  if (esDemandado) {
    if (RE_MONITORIO.test(t)) {
      return {
        tipo: "tramite",
        tramiteId: "civil-monitorio-arrendamiento",
        etiqueta: "Monitorio de Arrendamiento: 10 días CORRIDOS desde la notificación (Ley 18.101, Arts. 18-C/18-F)",
        fechaNotificacion: fecha,
      };
    }
    if (RE_EJECUTIVO.test(t)) {
      return {
        tipo: "tramite",
        tramiteId: "civil-ejecutivo-excepciones",
        etiqueta: "Juicio Ejecutivo — Oposición de Excepciones: 8 días hábiles desde el requerimiento de pago (Art. 459/462 CPC)",
        fechaNotificacion: fecha,
      };
    }
    if (/demand[aá]|contestaci[oó]n|emplazamiento/i.test(t)) {
      return {
        tipo: "tramite",
        tramiteId: "civil-contestacion-ordinario",
        etiqueta: "Contestación de Demanda Ordinaria: 18 días hábiles + emplazamiento (Art. 258/259 CPC)",
        fechaNotificacion: fecha,
      };
    }
  }

  // Laboral: trabajador despedido — plazo fatal REAL de la acción (60 días).
  if (!esDemandado && RE_DESPIDO.test(t)) {
    return {
      tipo: "tramite",
      tramiteId: "laboral-reclamacion-despido",
      etiqueta: "Demanda por Despido: 60 días hábiles desde la separación (Arts. 168/486 Código del Trabajo)",
    };
  }

  // B — demandante: sin plazo fatal para SU posición.
  if (esDemandante) {
    return {
      tipo: "sin_plazo",
      motivo: "Eres la parte demandante: no corre plazo fatal para tu posición. Los plazos de contestación corren para la contraparte una vez notificada. Si te refieres a una demanda recibida, indica la fecha de notificación.",
    };
  }

  // C — consulta por prescripción: límite, no plazo de trámite. Cambiaria
  // (pagaré/letra/cheque: 1 año, Ley 18.092 Art. 98) u ordinaria (deuda en
  // general: 5 años, CC Art. 2515) según lo que mencione el caso.
  if (RE_PRESCRIPCION.test(t) && RE_DEUDA_LARGO.test(t) && !esDemandado) {
    const cambiaria = /pagar[eé]|letra\s+de\s+cambio|cheque/i.test(t);
    return {
      tipo: "prescripcion",
      motivo: cambiaria
        ? "La prescripción es un LÍMITE de la acción (la acción cambiaria del pagaré prescribe en 1 año desde el vencimiento, Ley 18.092 Art. 98), no un plazo fatal para actuar hoy. Revisa la fecha límite con el informe."
        : "La prescripción es un LÍMITE de la acción (la deuda ordinaria prescribe en 5 años desde que se hizo exigible, Código Civil Art. 2515), no un plazo fatal para actuar hoy. Revisa la fecha límite con el informe.",
    };
  }

  // D — nada detectable.
  return null;
}
