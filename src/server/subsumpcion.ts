// Capa ⑤⑥ del pipeline: hechos tipificados (slots) + reglas de subsunción
// para normas top. Determinista: no LLM. Salida para inyectar al prompt.

export type SlotTri = "si" | "no" | "no_consta";

export interface HechosTipificados {
  // ── Laboral ──
  despidoMencionado: boolean;
  cotizacionesMora: SlotTri;
  pagoCotizacionesAntesTermino: SlotTri;
  fechaTermino: string | null;
  feriadoOHeMencionado: boolean;
  cartaDespidoMencionada: boolean;
  tutelaMencionada: boolean;
  // ── Civil ──
  clausulaPenalMencionada: boolean;
  incumplimientoContrato: boolean;
  prescripcionMencionada: boolean;
  viciosOcultosMencionados: boolean;
  comunidadBienesMencionada: boolean;
  cobroDeudaMencionado: boolean;
  contratoFirmadoMencionado: boolean;
  // ── Familia ──
  arrendamientoMencionado: boolean;
  alimentosMencionados: boolean;
  // ── Tránsito ──
  multaJPLMencionada: boolean;
  prescripcionMultasMencionada: boolean;
  suspensionLicenciaMencionada: boolean;
  alcoholemiaMencionada: boolean;
  accidenteTransitoMencionado: boolean;
  tagVencidoMencionado: boolean;
}

export interface HipotesisSubsuncion {
  normaKey: string;
  etiqueta: string;
  hipotesis: string;
  confianza: "alta" | "media" | "baja";
  slotsUsados: string[];
}

const RE = {
  // ── Laboral ──
  despido: /\bdespid(?:o|a|os|as|ir|ieron)?\b|\bt[eé]rmino\s+(?:del?\s+)?contrato\b|\bnecesidades?\s+de\s+la\s+empresa\b/i,
  cotMora: /\bcotizaciones?\s+(?:impagas?|adeudadas?|atrasadas?|morosas?)\b|\bmora\s+previsional\b|\bsin\s+cotizaciones?\b/i,
  cotAlDia: /\bcotizaciones?\s+(?:al\s+d[ií]a|pagadas?|enteradas?|al\s+corriente)\b/i,
  pagoAntes: /\b(?:pag(?:o|aron|ado)|enterad[oa]s?)\s+(?:las\s+)?cotizaciones?.{0,40}(?:antes|previo).{0,30}(?:despido|t[eé]rmino)\b/i,
  fechaTerm: /\b(?:con\s+fecha|el\s+d[ií]a|con\s+fecha)\s+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}\s+de\s+\w+\s+de\s+\d{4})\b/i,
  feriadoHe: /\bferiado\b|\bvacaciones\b|\bhoras?\s+extraordinarias?\b|\bhoras?\s+extras?\b/i,
  carta: /\bcarta\s+de\s+despido\b|\bcomunicaci[oó]n\s+del?\s+despido\b/i,
  tutela: /\btutela\s+(?:laboral|de\s+derechos?\s+fundamentales?)\b/i,
  // ── Civil ──
  clausulaPenal: /\bcl[aá]usula\s+penal\b|\bpenal por\b|\bmulta de \d+\s*(?:UF|dólares|pesos)\b|\bsanción pecuniaria\b/i,
  incumplimiento: /\bincumpl(?:imiento|ió|iendo)\b|\bno (?:entregó|pagó|cumplió|respetó)\b|\bquebrantó\s+el\s+contrato\b/i,
  prescripcion: /\bprescripci[oó]n\b|\bprescrito\b|\bya (?:pasó|transcurrió) el tiempo\b/i,
  viciosOcultos: /\bvicios?\s+ocultos\b|\bfiltraciones\b|\bgrietas\s+estructurales\b|\bdefectos\s+(?:de\s+)?(?:construcción|fabricación)\b/i,
  comunidadBienes: /\bhered[ée]\b|\bcopropiedad\b|\bcomunidad\s+de\s+bienes\b|\bindivisión\b/i,
  cobroDeuda: /\bcobro\s+de\s+deuda\b|\bdeuda\s+(?:impaga|adeudada|morosa)\b|\bpagar[eé]\s+impago\b|\bfactura\s+impaga\b/i,
  contratoFirmado: /\bcontrato\s+(?:firmado|con firma|suscripto)\b|\bconvenio\s+(?:firmado|suscripto)\b/i,
  // ── Familia ──
  arriendo: /\barrendamiento\b|\barriendo\b|\barrendatari[oa]\b|\bdesahucio\b/i,
  alimentos: /\balimentos?\b|\bpensi[oó]n\s+alimenticia\b|\bLey\s*n?[°º.\s]*14\.?\s?908\b/i,
  // ── Tránsito ──
  multaJPL: /\bmulta\s+de\s+(?:tr[aá]nsito|transito)\b|\binfracci[oó]n\s+de\s+tr[aá]nsito\b|\bboleta\s+de\s+citaci[oó]n\b|\bJPL\b|\bjuzgado\s+de\s+polic[ií]a\s+local\b/i,
  prescripcionMultas: /\bprescripci[oó]n\s+de\s+multas\b|\bprescribir\s+multas\b|\bmultas\s+prescritas\b/i,
  suspensionLicencia: /\bsuspendieron\s+la\s+licencia\b|\bsuspensi[oó]n\s+de\s+licencia\b|\bsuspensi[oó]n\s+de\s+conducir\b/i,
  alcoholemia: /\balcoholemi[oa]\b|\bcontrol\s+de\s+alcoholemi[oa]\b|\bgramos\s+por\s+litro\b/i,
  accidenteTransito: /\bcolisi[oó]n\b|\bchoque\b|\batropello\b|\baccidente\s+de\s+tr[aá]nsito\b/i,
  tagVencido: /\bTAG\s+vencido\b|\bpermiso\s+de\s+circulaci[oó]n\s+vencido\b/i,
};

function tri(si: boolean, no: boolean): SlotTri {
  if (si && !no) return "si";
  if (no && !si) return "no";
  if (si && no) return "no_consta";
  return "no_consta";
}

export function extraerHechosTipificados(texto: string): HechosTipificados {
  const t = texto || "";
  return {
    // ── Laboral ──
    despidoMencionado: RE.despido.test(t),
    cotizacionesMora: tri(RE.cotMora.test(t), RE.cotAlDia.test(t) && !RE.cotMora.test(t)),
    pagoCotizacionesAntesTermino: tri(RE.pagoAntes.test(t), RE.cotMora.test(t)),
    fechaTermino: (() => {
      const m = t.match(RE.fechaTerm);
      return m ? m[1] : null;
    })(),
    feriadoOHeMencionado: RE.feriadoHe.test(t),
    cartaDespidoMencionada: RE.carta.test(t),
    tutelaMencionada: RE.tutela.test(t),
    // ── Civil ──
    clausulaPenalMencionada: RE.clausulaPenal.test(t),
    incumplimientoContrato: RE.incumplimiento.test(t),
    prescripcionMencionada: RE.prescripcion.test(t),
    viciosOcultosMencionados: RE.viciosOcultos.test(t),
    comunidadBienesMencionada: RE.comunidadBienes.test(t),
    cobroDeudaMencionado: RE.cobroDeuda.test(t),
    contratoFirmadoMencionado: RE.contratoFirmado.test(t),
    // ── Familia ──
    arrendamientoMencionado: RE.arriendo.test(t),
    alimentosMencionados: RE.alimentos.test(t),
    // ── Tránsito ──
    multaJPLMencionada: RE.multaJPL.test(t),
    prescripcionMultasMencionada: RE.prescripcionMultas.test(t),
    suspensionLicenciaMencionada: RE.suspensionLicencia.test(t),
    alcoholemiaMencionada: RE.alcoholemia.test(t),
    accidenteTransitoMencionado: RE.accidenteTransito.test(t),
    tagVencidoMencionado: RE.tagVencido.test(t),
  };
}

/** Reglas de inciso / hipótesis para el núcleo laboral-civil más frecuente. */
export function aplicarSubsuncion(h: HechosTipificados): HipotesisSubsuncion[] {
  const out: HipotesisSubsuncion[] = [];

  if (h.despidoMencionado && h.cotizacionesMora === "si") {
    out.push({
      normaKey: "CT-162 / L19631",
      etiqueta: "Ley Bustos / art. 162 CT — cotizaciones al despido",
      hipotesis:
        "Hipótesis: despido con eventual ineficacia o efectos del art. 162 CT si no se acredita pago de cotizaciones previsionales al momento del término (Ley 19.631). NO asumir convalidación por promesa de pago futuro.",
      confianza: h.pagoCotizacionesAntesTermino === "no" ? "alta" : "media",
      slotsUsados: ["despidoMencionado", "cotizacionesMora", "pagoCotizacionesAntesTermino"],
    });
  }

  if (h.despidoMencionado && h.feriadoOHeMencionado) {
    out.push({
      normaKey: "CT-feriado-HE",
      etiqueta: "Feriado / horas extraordinarias en contexto de despido",
      hipotesis:
        "Hipótesis: rubros de feriado y/o horas extraordinarias deben ser acreditados por quien los cobra. En contestación: negar saldo si no consta liquidación fehaciente; evitar allanamiento condicional ('si existiere').",
      confianza: "media",
      slotsUsados: ["despidoMencionado", "feriadoOHeMencionado"],
    });
  }

  if (h.tutelaMencionada) {
    out.push({
      normaKey: "CT-tutela",
      etiqueta: "Tutela de derechos fundamentales (procedimiento especial)",
      hipotesis:
        "Hipótesis: procedimiento de tutela laboral. Verificar plazo de interposición y derechos fundamentales invocados; no tratar como despido ordinario sin más.",
      confianza: "media",
      slotsUsados: ["tutelaMencionada"],
    });
  }

  if (h.arrendamientoMencionado) {
    out.push({
      normaKey: "L18101",
      etiqueta: "Arrendamiento de predios urbanos (Ley 18.101)",
      hipotesis:
        "Hipótesis: litigio de arrendamiento urbano. Anclar plazos y causales a Ley 18.101 + CC; no importar reglas laborales.",
      confianza: "media",
      slotsUsados: ["arrendamientoMencionado"],
    });
  }

  if (h.alimentosMencionados) {
    out.push({
      normaKey: "L14908",
      etiqueta: "Pensiones alimenticias (Ley 14.908)",
      hipotesis:
        "Hipótesis: materia de alimentos. Priorizar Ley 14.908 y tribunales de familia; no mezclar con cobro civil ordinario sin más.",
      confianza: "media",
      slotsUsados: ["alimentosMencionados"],
    });
  }

  // ── Civil ──
  if (h.clausulaPenalMencionada) {
    out.push({
      normaKey: "CC-1535-1542-1544-1556",
      etiqueta: "Cláusula penal contractual (CC arts. 1535, 1542, 1544, 1556)",
      hipotesis:
        "Hipótesis: cláusula penal en contrato de construcción o obra. El juez puede reducir la multa si es excesiva o parcialmente cumplida (art. 1535 CC). Exigir prueba del daño y del perjuicio real.",
      confianza: "alta",
      slotsUsados: ["clausulaPenalMencionada"],
    });
  }
  if (h.incumplimientoContrato && h.contratoFirmadoMencionado) {
    out.push({
      normaKey: "CC-1545-1556",
      etiqueta: "Incumplimiento de contrato (CC arts. 1545, 1556)",
      hipotesis:
        "Hipótesis: incumplimiento de obligaciones contractuales. Requerir cumplimiento forzado o indemnización de perjuicios (arts. 1548, 1553, 1555 CC).",
      confianza: "media",
      slotsUsados: ["incumplimientoContrato", "contratoFirmadoMencionado"],
    });
  }
  if (h.prescripcionMencionada) {
    out.push({
      normaKey: "CC-2514-2523",
      etiqueta: "Prescripción extintiva (CC arts. 2514, 2523)",
      hipotesis:
        "Hipótesis: prescripción de la acción civil. Verificar el plazo aplicable (5 años general, 1 año para ciertas acciones) y si la deuda está prescrita.",
      confianza: "media",
      slotsUsados: ["prescripcionMencionada"],
    });
  }
  if (h.viciosOcultosMencionados) {
    out.push({
      normaKey: "CC-1854-1858",
      etiqueta: "Vicios ocultos en compraventa (CC arts. 1854, 1858)",
      hipotesis:
        "Hipótesis: acción por vicios ocultos en venta de inmueble. Plazo breve para ejercer la acción desde el descubrimiento del vicio.",
      confianza: "media",
      slotsUsados: ["viciosOcultosMencionados"],
    });
  }
  if (h.comunidadBienesMencionada) {
    out.push({
      normaKey: "CC-2305",
      etiqueta: "Comunidad de bienes / copropiedad (CC art. 2305)",
      hipotesis:
        "Hipótesis: copropiedad o comunidad de bienes. Cada comunero puede disponer de su parte; la división o venta requiere acuerdo o juicio de partición.",
      confianza: "media",
      slotsUsados: ["comunidadBienesMencionada"],
    });
  }
  if (h.cobroDeudaMencionado) {
    out.push({
      normaKey: "CC-2514",
      etiqueta: "Cobro de deuda y prescripción (CC art. 2514)",
      hipotesis:
        "Hipótesis: cobro de deuda civil. Verificar si la acción está prescrita y qué documento sustenta la deuda (pagaré, factura, contrato).",
      confianza: "media",
      slotsUsados: ["cobroDeudaMencionado"],
    });
  }

  // ── Tránsito ──
  if (h.multaJPLMencionada || h.prescripcionMultasMencionada) {
    out.push({
      normaKey: "L18290-L18287",
      etiqueta: "Multas e infracciones de tránsito (Ley 18.290, Ley 18.287)",
      hipotesis:
        "Hipótesis: infracción de tránsito en Juzgado de Policía Local. Verificar canal de ingreso (online/presencial), plazo de apelación (5 días, Ley 18.287 art. 32) y posibilidad de prescripción de la multa.",
      confianza: h.prescripcionMultasMencionada ? "alta" : "media",
      slotsUsados: ["multaJPLMencionada", "prescripcionMultasMencionada"],
    });
  }
  if (h.suspensionLicenciaMencionada) {
    out.push({
      normaKey: "L18290-L18287",
      etiqueta: "Suspensión de licencia de conducir (Ley 18.290, Ley 18.287)",
      hipotesis:
        "Hipótesis: suspensión de licencia por infracción de tránsito. Puede apelarse ante el JPL dentro del plazo fatal de 5 días.",
      confianza: "alta",
      slotsUsados: ["suspensionLicenciaMencionada"],
    });
  }
  if (h.alcoholemiaMencionada) {
    out.push({
      normaKey: "L18290-L18287",
      etiqueta: "Alcoholemia y control de alcoholemia (Ley 18.290, Ley 18.287)",
      hipotesis:
        "Hipótesis: control de alcoholemia positivo. Verificar el grado de alcoholemia y la sanción aplicable (multa, suspensión de licencia, curso de educación vial).",
      confianza: "alta",
      slotsUsados: ["alcoholemiaMencionada"],
    });
  }
  if (h.accidenteTransitoMencionado) {
    out.push({
      normaKey: "L18290-L18287",
      etiqueta: "Accidente de tránsito (Ley 18.290, Ley 18.287)",
      hipotesis:
        "Hipótesis: colisión o accidente de tránsito con citación al JPL. Preparar defensa ante el tribunal de policía local.",
      confianza: "media",
      slotsUsados: ["accidenteTransitoMencionado"],
    });
  }
  if (h.tagVencidoMencionado) {
    out.push({
      normaKey: "L18290-L18287",
      etiqueta: "TAG vencido / permiso de circulación (Ley 18.290, Ley 18.287)",
      hipotesis:
        "Hipótesis: infracción por TAG vencido o permiso de circulación al día. Verificar si corresponde multa o solo amonestación.",
      confianza: "media",
      slotsUsados: ["tagVencidoMencionado"],
    });
  }

  return out;
}

/** Bloque compacto para system/user prompt del draft o premium. */
export function bloquePromptSubsuncion(hips: HipotesisSubsuncion[], hechos: HechosTipificados): string {
  if (!hips.length) return "";
  const lines = hips.map(
    (h, i) =>
      `${i + 1}. [${h.confianza}] ${h.etiqueta} (${h.normaKey})\n   ${h.hipotesis}`,
  );
  return (
    `\n[SUBSUNCIÓN DETERMINISTA — hipótesis de normas top; no son fallos judiciales]\n` +
    `Slots: despido=${hechos.despidoMencionado} cotMora=${hechos.cotizacionesMora} pagoCotAntesTermino=${hechos.pagoCotizacionesAntesTermino} feriado/HE=${hechos.feriadoOHeMencionado} clausulaPenal=${hechos.clausulaPenalMencionada} incumplimiento=${hechos.incumplimientoContrato} prescripcion=${hechos.prescripcionMencionada} viciosOcultos=${hechos.viciosOcultosMencionados} comunidadBienes=${hechos.comunidadBienesMencionada} cobroDeuda=${hechos.cobroDeudaMencionado} contratoFirmado=${hechos.contratoFirmadoMencionado} alimentos=${hechos.alimentosMencionados} multaJPL=${hechos.multaJPLMencionada} prescripcionMultas=${hechos.prescripcionMultasMencionada} suspensionLicencia=${hechos.suspensionLicenciaMencionada} alcoholemia=${hechos.alcoholemiaMencionada} accidenteTransito=${hechos.accidenteTransitoMencionado} tagVencido=${hechos.tagVencidoMencionado}\n` +
    lines.join("\n") +
    `\nUsa estas hipótesis como marco; no inventes requisitos de inciso que no consten en BCN/documento.\n`
  );
}
