import React, { useEffect, useState } from 'react';
import { PROCEDURAL_PRESETS } from '../data/chileanLegalData';
import { calculateChileanDeadline, formatDateChile } from '../utils/deadlineCalculator';
import { Calculator, Calendar, AlertTriangle, Lock, ShieldAlert, CreditCard, Info } from 'lucide-react';

interface PlazoWidgetProp {
  tipo: 'tramite' | 'sin_plazo' | 'prescripcion';
  tramiteId?: string;
  etiqueta?: string;
  motivo?: string;
  fechaNotificacion?: string;
}

interface DeadlineCalculatorProps {
  isUnlocked?: boolean;
  onOpenPayment?: () => void;
  /** Fase I.4: estado de plazos derivado del CASO por el servidor. */
  plazoWidget?: PlazoWidgetProp | null;
  notificationDate?: string;
}

/**
 * Fase I.4 — estados de plazos (decisión del dueño):
 *   A (tramite): el caso tiene plazo fatal REAL para la posición del usuario
 *      → el trámite queda seleccionado y el countdown corre.
 *   B (sin_plazo): demandante / sin emplazamiento → SIN countdown: la nota
 *      honesta reemplaza la cuenta. No se fabrica urgencia.
 *   C (prescripcion): el límite es de prescripción → nota de LÍMITE, sin
 *      countdown de trámite.
 *   D (null / sin selección): selección manual. Nada auto-seleccionado.
 */
export const DeadlineCalculatorComponent: React.FC<DeadlineCalculatorProps> = ({
  isUnlocked = false,
  onOpenPayment,
  plazoWidget = null,
  notificationDate,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    plazoWidget?.tipo === 'tramite' && plazoWidget.tramiteId ? plazoWidget.tramiteId : null
  );
  const [startDateStr, setStartDateStr] = useState<string>(
    plazoWidget?.fechaNotificacion || notificationDate || new Date().toISOString().split('T')[0]
  );
  const [customDays, setCustomDays] = useState<number>(18);
  const [customType, setCustomType] = useState<'habiles_cpc' | 'habiles_laboral' | 'corridos'>('habiles_cpc');
  const [isCustom, setIsCustom] = useState<boolean>(false);

  // Fase I.4: cuando llega un caso nuevo (plazoWidget cambia), el widget se
  // re-sincroniza con el estado REAL del caso — nunca con un default fijo.
  useEffect(() => {
    if (plazoWidget?.tipo === 'tramite' && plazoWidget.tramiteId) {
      setSelectedPresetId(plazoWidget.tramiteId);
      setIsCustom(false);
      if (plazoWidget.fechaNotificacion) setStartDateStr(plazoWidget.fechaNotificacion);
    } else {
      // B / C / D: sin auto-selección. Sin countdown hasta que el usuario
      // elija un trámite con conocimiento de causa.
      setSelectedPresetId(null);
      setIsCustom(false);
    }
    if (plazoWidget?.fechaNotificacion) setStartDateStr(plazoWidget.fechaNotificacion);
    else if (notificationDate) setStartDateStr(notificationDate);
  }, [plazoWidget, notificationDate]);

  const activePreset = selectedPresetId
    ? PROCEDURAL_PRESETS.find((p) => p.id === selectedPresetId) || null
    : null;

  const daysNumber = isCustom ? customDays : activePreset?.days;
  const deadlineType = isCustom ? customType : activePreset?.type;

  // Sin trámite seleccionado (estados B/C/D sin elección manual): no hay
  // resultado que mostrar — mostrar la nota honesta del estado.
  const hayCalculo = (isCustom || !!activePreset) && daysNumber !== undefined && !!deadlineType;
  const result = hayCalculo ? calculateChileanDeadline(startDateStr, daysNumber!, deadlineType!) : null;
  const targetDateFormatted = result ? formatDateChile(new Date(result.targetDate + 'T00:00:00')) : '';

  const tramiteSugerido = plazoWidget?.tipo === 'tramite';

  return (
    <div className="space-y-6">

      {/* Title & Introduction */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-800 font-bold shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Calculadora de Plazos Finales Procedimentales de Chile</h2>
            <p className="text-xs text-slate-500">
              Cálculo de días hábiles procesales conforme al Art. 66 del CPC (Lunes a Sábado), Código del Trabajo (Lunes a Viernes) y feriados en Chile.
            </p>
          </div>
        </div>
        <div className="text-xs bg-orange-50 border border-orange-200 px-3 py-1.5 rounded-lg text-orange-900 font-bold flex items-center gap-1.5 shrink-0">
          <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
          <span>¡Regla de Oro!: El plazo corre al día siguiente de la notificación legal.</span>
        </div>
      </div>

      {!isUnlocked && (
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-blue-800 rounded-xl p-6 text-white text-center shadow-lg space-y-4">
          <div className="inline-flex p-3 rounded-full bg-blue-600/30 border border-blue-400/40 text-amber-400">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-extrabold text-white">
            Calculadora de Plazos Finales Bloqueada
          </h3>
          <p className="text-xs text-slate-300 max-w-lg mx-auto leading-relaxed">
            Ingresa los antecedentes de tu caso en la pantalla principal para activar el diagnóstico. La calculadora se desbloquea en tiempo real al realizar el pago único del informe.
          </p>
          <button
            onClick={onOpenPayment}
            className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <CreditCard className="w-4 h-4 text-amber-300" />
            <span>Desbloquear todo el informe por $19.990 CLP</span>
          </button>
        </div>
      )}

      {/* Fase I.4 — nota de estado del caso (A/B/C): lo que el diagnóstico
          detectó para TU caso, dicho honestamente. */}
      {plazoWidget && plazoWidget.tipo !== 'tramite' && (
        <div className={`p-4 rounded-lg border space-y-1.5 ${plazoWidget.tipo === 'sin_plazo' ? 'bg-emerald-50 border-emerald-200' : 'bg-blue-50 border-blue-200'}`}>
          <div className={`flex items-center gap-2 font-bold text-sm ${plazoWidget.tipo === 'sin_plazo' ? 'text-emerald-900' : 'text-blue-900'}`}>
            <Info className="w-4 h-4 shrink-0" />
            {plazoWidget.tipo === 'sin_plazo' ? 'Sin plazo fatal para tu posición' : 'Límite de prescripción (no es un plazo para actuar hoy)'}
          </div>
          <p className={`text-xs leading-relaxed ${plazoWidget.tipo === 'sin_plazo' ? 'text-emerald-950/90' : 'text-blue-950/90'}`}>
            {plazoWidget.motivo}
          </p>
        </div>
      )}

      <div className={`grid grid-cols-1 lg:grid-cols-3 gap-6 relative ${!isUnlocked ? 'filter blur-[3px] opacity-40 pointer-events-none select-none' : ''}`}>

        {/* Left Column: Input Form & Presets */}
        <div className="lg:col-span-1 bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-5">

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              1. Selecciona Trámite / Plazo Frecuente
              {tramiteSugerido && (
                <span className="ml-2 normal-case tracking-normal text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                  Sugerido según tu caso
                </span>
              )}
            </label>
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {PROCEDURAL_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setSelectedPresetId(preset.id);
                    setIsCustom(false);
                  }}
                  className={`w-full text-left p-2.5 rounded border text-xs transition-all ${
                    !isCustom && selectedPresetId === preset.id
                      ? 'bg-blue-600 border-blue-600 text-white font-semibold shadow-sm'
                      : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <p className="font-semibold">{preset.name}</p>
                  <p className="text-[11px] opacity-80 mt-0.5">{preset.article}</p>
                </button>
              ))}

              <button
                type="button"
                onClick={() => setIsCustom(true)}
                className={`w-full text-left p-2.5 rounded border text-xs transition-all ${
                  isCustom
                    ? 'bg-amber-500 border-amber-500 text-slate-950 font-bold shadow-sm'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                ⚙️ Configurar Plazo Personalizado
              </button>
            </div>
          </div>

          {/* Custom controls if custom selected */}
          {isCustom && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <div>
                <label className="block text-xs text-slate-700 mb-1 font-semibold">Número de días:</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={customDays}
                  onChange={(e) => setCustomDays(parseInt(e.target.value) || 1)}
                  className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-xs text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-700 mb-1 font-semibold">Tipo de días:</label>
                <select
                  value={customType}
                  onChange={(e) => setCustomType(e.target.value as any)}
                  className="w-full bg-white border border-slate-200 rounded px-3 py-1.5 text-xs text-slate-900"
                >
                  <option value="habiles_cpc">Días hábiles CPC (Lunes a Sábado, sin domingos ni festivos)</option>
                  <option value="habiles_laboral">Días hábiles Laboral/Admin (Lunes a Viernes)</option>
                  <option value="corridos">Días corridos (Días de calendario continuos)</option>
                </select>
              </div>
            </div>
          )}

          {/* Notification Date Input */}
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-blue-600" />
              2. Fecha de Notificación Legal
            </label>
            <input
              type="date"
              value={startDateStr}
              onChange={(e) => setStartDateStr(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Fecha en que te entregaron la cédula o notificación oficial.
            </p>
          </div>

        </div>

        {/* Right Columns: Results Card & Legal Breakdown */}
        <div className="lg:col-span-2 space-y-6">

          {/* Fase I.4 — sin trámite seleccionado: panel honesto, SIN countdown. */
          !hayCalculo || !result || !activePreset ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm space-y-3 text-slate-900">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-slate-500" />
                <h3 className="text-base font-bold text-slate-900">Calcula un plazo solo cuando exista</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {!selectedPresetId && !isCustom
                  ? 'Ningún trámite está seleccionado: esta calculadora no asume que tienes un plazo corriendo. Si tu caso tiene una notificación con plazo fatal, elige el trámite correspondiente en la lista; si no lo sabes, revisa la sección "Semáforo de urgencia" del informe.'
                  : 'Configura el plazo personalizado para ver el cálculo.'}
              </p>
              {plazoWidget?.tipo === 'tramite' && plazoWidget.etiqueta && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                  {plazoWidget.etiqueta}
                </p>
              )}
            </div>
          ) : (
          <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-sm space-y-6 text-slate-900">

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                  {!isCustom ? activePreset.code : 'Plazo Personalizado'}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  {!isCustom ? activePreset.name : `${customDays} días (${customType})`}
                </h3>
                <p className="text-xs text-blue-800 font-mono font-medium mt-1">
                  {!isCustom ? activePreset.article : ''}
                </p>
              </div>

              {/* Days Remaining Badge */}
              <div
                className={`px-4 py-2.5 rounded-lg border text-center shadow-xs ${
                  result.isExpired
                    ? 'bg-red-100 border-red-300 text-red-900'
                    : result.daysRemaining <= 3
                    ? 'bg-amber-100 border-amber-300 text-amber-900 animate-pulse'
                    : 'bg-emerald-100 border-emerald-300 text-emerald-900'
                }`}
              >
                <span className="block text-[10px] uppercase font-bold tracking-widest opacity-80">
                  {result.isExpired ? '¡PLAZO VENCIDO!' : 'TE QUEDAN'}
                </span>
                <span className="text-2xl font-extrabold tracking-tight">
                  {result.isExpired
                    ? `${Math.abs(result.daysRemaining)} DÍAS VENCIDO`
                    : `${result.daysRemaining} DÍAS CALENDARIO`}
                </span>
              </div>
            </div>

            {/* Target Expiration Date Big Box */}
            <div className="p-5 rounded-lg bg-slate-50 border border-slate-200 text-center space-y-2">
              <span className="text-xs uppercase font-bold text-blue-900 tracking-wider">
                FECHA DE VENCIMIENTO Y VENCIMIENTO DE PLAZO FATAL:
              </span>
              <p className="text-2xl sm:text-3xl font-extrabold text-blue-900 capitalize tracking-tight">
                {targetDateFormatted}
              </p>
              <p className="text-xs text-slate-600 max-w-lg mx-auto">
                {result.typeExplanation}
              </p>
            </div>

            {/* Computation Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg">
                <span className="block text-lg font-bold text-slate-900">{result.totalDaysAdded}</span>
                <span className="text-[11px] text-slate-500">Días fijados por Ley</span>
              </div>

              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg">
                <span className="block text-lg font-bold text-amber-700">{result.sundaysSkipped}</span>
                <span className="text-[11px] text-slate-500">Domingos Inhábiles</span>
              </div>

              {result.saturdaysSkipped !== undefined && result.saturdaysSkipped > 0 && (
                <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg">
                  <span className="block text-lg font-bold text-blue-700">{result.saturdaysSkipped}</span>
                  <span className="text-[11px] text-slate-500">Sábados excluidos</span>
                </div>
              )}

              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg">
                <span className="block text-lg font-bold text-indigo-700">{result.holidaysSkipped.length}</span>
                <span className="text-[11px] text-slate-500">Feriados en Chile</span>
              </div>
            </div>

            {/* List of holidays skipped if any */}
            {result.holidaysSkipped.length > 0 && (
              <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <strong className="text-amber-800">Feriados descontados en el período:</strong>{' '}
                {result.holidaysSkipped.map((f) => formatDateChile(new Date(f + 'T00:00:00'))).join(', ')}.
              </div>
            )}

            {/* Warning consequence if missed */}
            {!isCustom && (
              <div className="p-4 bg-red-50 border-l-4 border-red-600 rounded-r-lg space-y-1.5 text-xs text-red-950 font-medium">
                <div className="flex items-center gap-2 font-bold text-red-900 text-sm">
                  <ShieldAlert className="w-4 h-4 text-red-600" />
                  Consecuencia Legal Inminente si no se actúa a tiempo:
                </div>
                <p className="leading-relaxed text-red-900/90">{activePreset.consequenceIfMissed}</p>
              </div>
            )}

          </div>
          )}

        </div>

      </div>

    </div>
  );
};
