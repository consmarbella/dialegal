// PersonasPage.tsx — FASE 8: LegalHelp Personas.
// Interfaz sencilla para personas naturales, sin tecnicismos innecesarios.
import React, { useState } from 'react';
import { FileText, ShieldCheck, Clock, ArrowRight, CheckCircle, AlertTriangle } from 'lucide-react';

interface PersonasPageProps {}

export const PersonasPage: React.FC<PersonasPageProps> = () => {
  const [step, setStep] = useState<'intro' | 'consulta' | 'resultado' | 'pasos'>('intro');
  const [userStory, setUserStory] = useState('');
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const PASOS = [
    { icon: <FileText className="w-5 h-5" />, title: "Cuéntanos qué te pasa", desc: "Explica tu situación legal con tus propias palabras." },
    { icon: <ShieldCheck className="w-5 h-5" />, title: "Analizamos tu caso", desc: "Revisamos tu relato contra la legislación chilena vigente." },
    { icon: <Clock className="w-5 h-5" />, title: "Tus próximos pasos", desc: "Te damos una lista concreta de qué hacer en las próximas 24-72 horas." },
  ];

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userStory.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userStory, documentText: '', area: null, notificationDate: '', audience: 'persona' }),
      });
      const data = await res.json();
      if (res.ok && !data.error) {
        setAnalysis(data.analysis);
        setStep('resultado');
      } else {
        alert(data.error || 'No se pudo analizar el caso. Intenta nuevamente.');
      }
    } catch {
      alert('Error conectando con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'intro') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-blue-600" />
                <span className="text-xl font-bold text-slate-800 tracking-tight">LegalHelp<span className="text-blue-600">.cl</span></span>
              </div>
              <nav className="hidden md:flex gap-6 text-sm font-medium text-slate-600">
                <a href="/" className="hover:text-blue-600">Inicio</a>
                <a href="/abogados" className="hover:text-blue-600">Soy abogado</a>
              </nav>
            </div>
          </div>
        </header>

        <section className="py-20 sm:py-28 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h1 className="text-4xl sm:text-5xl font-bold text-slate-900 mb-6 leading-tight">
              ¿Cómo quieres usar LegalHelp?
            </h1>
            <p className="text-lg text-slate-600 max-w-xl mx-auto leading-relaxed">
              Selecciona tu perfil para ver la experiencia adaptada a ti.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <button
              onClick={() => setStep('consulta')}
              className="bg-white border-2 border-blue-600 rounded-2xl p-8 hover:bg-blue-50 hover:border-blue-700 transition-all flex flex-col items-center gap-4 text-left"
            >
              <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 mb-2">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Soy persona o cliente</h3>
              <p className="text-slate-600 text-sm">
                Comprende tu situación legal, conoce tus derechos y descubre los pasos que puedes seguir.
              </p>
            </button>
            <button
              onClick={() => window.location.href = '/abogados'}
              className="bg-white border-2 border-slate-200 rounded-2xl p-8 hover:bg-slate-50 hover:border-slate-400 transition-all flex flex-col items-center gap-4 text-left"
            >
              <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-600 mb-2">
                <BriefcaseIcon />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Soy abogado</h3>
              <p className="text-slate-600 text-sm">
                Herramientas profesionales para investigación, análisis de expedientes y redacción de escritos.
              </p>
            </button>
          </div>

          <div className="mt-16 grid md:grid-cols-3 gap-6">
            {PASOS.map((paso, i) => (
              <div key={i} className="flex flex-col items-center gap-3 text-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${i === 0 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'}`}>
                  {paso.icon}
                </div>
                <div className={`text-sm font-medium ${i === 0 ? 'text-blue-600' : 'text-slate-600'}`}>{paso.title}</div>
                <div className="text-xs text-slate-400 max-w-xs">{paso.desc}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (step === 'consulta') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <button onClick={() => setStep('intro')} className="flex items-center gap-2 text-slate-600 hover:text-blue-600">
                <ArrowRight className="w-4 h-4 rotate-180" /> Volver
              </button>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-blue-600" />
                <span className="text-xl font-bold text-slate-800 tracking-tight">LegalHelp<span className="text-blue-600">.cl</span></span>
              </div>
            </div>
          </div>
        </header>

        <section className="py-12 max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Analiza tu situación legal</h2>
            <p className="text-slate-600 mb-6">
              Cuéntanos qué te está pasando. No necesitas usar lenguaje jurídico: explica con tus propias palabras qué te preocupa.
            </p>
            <form onSubmit={handleAnalyze} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">¿Qué te está ocurriendo?</label>
                <textarea
                  className="w-full h-64 rounded-xl border border-slate-200 p-4 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none font-sans text-slate-900"
                  placeholder="Ejemplo: Me llegaron multas de tránsito del juzgado de policía local y no sé si puedo prescribirlas..."
                  value={userStory}
                  onChange={(e) => setUserStory(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading || !userStory.trim()}
                className="w-full bg-blue-600 disabled:bg-slate-300 hover:bg-blue-700 text-white py-4 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2"
              >
                {loading ? <span className="flex items-center gap-2"><svg className="w-4 h-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 2 5.373 2 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l-1.664 1.665c-.778-.778-1.21-1.842-1.21-2.956A7.962 7.962 0 014 12zm0 0zm2.586-9.424c.373.373.586.879.586 1.471 0 .592-.213 1.098-.586 1.471l-2.828 2.828c-.373.373-.879.586-1.471.586-.592 0-1.098-.213-1.471-.586l-2.828-2.828c-.373-.373-.586-.879-.586-1.471 0-.592.213-1.098.586-1.471l2.828-2.828c.373-.373.879-.586 1.471-.586.592 0 1.098.213 1.471.586zM12 18a.75.75 0 01.75.75v1.5c0 .414-.336.75-.75.75H.75a.75.75 0 01-.75-.75V12a.75.75 0 01.75-.75h1.5c.414 0 .75.336.75.75v1.5a.75.75 0 01-.75.75zm-3.464-4.586c.373.373.586.879.586 1.471 0 .592-.213 1.098-.586 1.471l-2.828 2.828c-.373.373-.879.586-1.471.586-.592 0-1.098-.213-1.471-.586l-2.828-2.828c-.373-.373-.586-.879-.586-1.471 0-.592.213-1.098.586-1.471l2.828-2.828c.373-.373.879-.586 1.471-.586.592 0 1.098.213 1.471.586z" /></svg> Analizando...</span> : 'Analizar mi caso'}
              </button>
              <p className="text-xs text-slate-400 text-center">
                Este análisis es orientación generada por IA. No reemplaza el consejo de un abogado habilitado.
              </p>
            </form>
          </div>
        </section>
      </div>
    );
  }

  if (step === 'resultado' && analysis) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <button onClick={() => setStep('consulta')} className="flex items-center gap-2 text-slate-600 hover:text-blue-600">
                <ArrowRight className="w-4 h-4 rotate-180" /> Volver
              </button>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-blue-600" />
                <span className="text-xl font-bold text-slate-800 tracking-tight">LegalHelp<span className="text-blue-600">.cl</span></span>
              </div>
            </div>
          </div>
        </header>

        <section className="py-12 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
            <div className="flex items-start gap-3 mb-6">
              <CheckCircle className="w-6 h-6 text-emerald-500 flex-shrink-0" />
              <div>
                <h2 className="text-xl font-bold text-slate-900">Análisis listo</h2>
                <p className="text-sm text-slate-600">Revisa los resultados a continuación</p>
              </div>
            </div>
            <div className="prose prose-slate max-w-none">
              {analysis}
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100">
              <p className="text-xs text-slate-500">
                ¿Te quedaron dudas? Puedes hacer otra consulta o hablar con un abogado para revisar tu caso en detalle.
              </p>
              <button
                onClick={() => { setAnalysis(null); setStep('consulta'); }}
                className="mt-4 text-sm text-blue-600 hover:text-blue-700 font-medium underline"
              >
                Hacer otra consulta
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (step === 'pasos') {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <button onClick={() => setStep('intro')} className="flex items-center gap-2 text-slate-600 hover:text-blue-600">
                <ArrowRight className="w-4 h-4 rotate-180" /> Volver
              </button>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-blue-600" />
                <span className="text-xl font-bold text-slate-800 tracking-tight">LegalHelp<span className="text-blue-600">.cl</span></span>
              </div>
            </div>
          </div>
        </header>

        <section className="py-12 max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Tus próximos pasos</h2>
            <p className="text-slate-600 mb-6">
              Aquí tienes una lista de acciones concretas que puedes tomar hoy mismo.
            </p>
            <ol className="space-y-4 text-slate-600">
              <li className="flex gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">1</div>
                <span>Guarda todos los documentos relacionados con tu caso (contratos, cartas, notificaciones).</span>
              </li>
              <li className="flex gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">2</div>
                <span>Anota la fecha en que recibiste cualquier notificación legal.</span>
              </li>
              <li className="flex gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">3</div>
                <span>Ingresa a la Oficina Judicial Virtual (OJV) con tu ClaveÚnica para revisar el estado de tu causa.</span>
              </li>
              <li className="flex gap-3">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-sm font-bold">4</div>
                <span>Si hay un plazo fatal cercano, contacta a un abogado lo antes posible.</span>
              </li>
            </ol>
            <div className="mt-8 p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-800">Importante</p>
                  <p className="text-xs text-amber-700 mt-1">
                    Esta información es orientación generada por IA. No reemplaza el patrocinio de un abogado habilitado. Si tu caso es complejo o tiene plazos cortos, consulta con un abogado o la Corporación de Asistencia Judicial (CAJ).
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return null;
};

// Icono breve para Briefcase (evita import extra)
function BriefcaseIcon() {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
  );
}