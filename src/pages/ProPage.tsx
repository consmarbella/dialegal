// ProPage.tsx — FASE 9: LegalHelp Pro.
// Workspace profesional para abogados: investigación, análisis de expedientes,
// teoría del caso, redacción de escritos, abogado contrario, gestión de causas.
import React, { useState } from 'react';
import { TrackingPanel } from '../components/TrackingPanel';
import { FileText, Briefcase, Scale, Search, ShieldCheck, Users, File, AlertTriangle, Zap } from 'lucide-react';

interface ProPageProps {}

export const ProPage: React.FC<ProPageProps> = () => {
  const [activeTab, setActiveTab] = useState<'investigacion' | 'expediente' | 'teoria' | 'redaccion' | 'contrario' | 'gestion'>('investigacion');

  const TABS = [
    { id: 'investigacion', label: 'Investigación jurídica', icon: <Search className="w-5 h-5" /> },
    { id: 'expediente', label: 'Análisis de expediente', icon: <File className="w-5 h-5" /> },
    { id: 'teoria', label: 'Teoría del caso', icon: <Scale className="w-5 h-5" /> },
    { id: 'redaccion', label: 'Redacción jurídica', icon: <FileText className="w-5 h-5" /> },
    { id: 'contrario', label: 'Abogado Contrario', icon: <Users className="w-5 h-5" /> },
    { id: 'gestion', label: 'Gestión de causas', icon: <ShieldCheck className="w-5 h-5" /> },
  ];

  const MODULES = {
    investigacion: {
      title: 'Investigación jurídica',
      desc: 'Busca legislación, artículos, versiones históricas y jurisprudencia con fuentes oficiales verificables.',
      features: [
        'Búsqueda de normas por número de ley o artículo',
        'Versiones históricas de leyes (vigencia aplicable)',
        'Jurisprudencia de la Corte Suprema con rol y fecha',
        'Exportación de fuentes citadas',
      ],
    },
    expediente: {
      title: 'Análisis de expedientes',
      desc: 'Carga múltiples documentos (PDF, DOCX) y extrae antecedentes, partes, cronología procesal y contradicciones.',
      features: [
        'Carga de documentos PDF y DOCX con OCR',
        'Extracción automática de antecedentes',
        'Cronología procesal del expediente',
        'Identificación de contradicciones entre partes',
      ],
    },
    teoria: {
      title: 'Teoría del caso',
      desc: 'Construye pretensiones, hechos, fundamentos, matriz de pruebas y evalúa riesgos y alternativas procesales.',
      features: [
        'Pretensiones y fundamentos jurídicos',
        'Matriz de pruebas (documental, testimonial, pericial)',
        'Argumentos y contraargumentos',
        'Riesgos procesales y alternativas de vía',
      ],
    },
    redaccion: {
      title: 'Redacción jurídica',
      desc: 'Genera demandas, contestaciones, excepciones, recursos, otrosíes e informes. Todo editable y exportable a DOCX/PDF.',
      features: [
        'Plantillas de escritos judiciales chilenos',
        'Documentos editables y revisables',
        'Exportación a DOCX y PDF',
        'Campos pendientes marcados [DATO FALTANTE]',
      ],
    },
    contrario: {
      title: 'Abogado Contrario',
      desc: 'Carga tu demanda o contestación y el sistema identifica cómo podría cuestionarla la contraparte, con legislación y jurisprudencia verificadas.',
      features: [
        'Análisis adversarial de tu escrito',
        'Identificación de objeciones y contraargumentos',
        'Jurisprudencia desfavorable a tu posición',
        'Sugerencias de réplica y reforzamiento',
      ],
    },
    gestion: {
      title: 'Gestión de causas',
      desc: 'Expedientes separados, historial, documentos, cronología, calendario, plazos, notas e informes.',
      features: [
        'Expedientes independientes por cliente/causa',
        'Calendario de plazos procesales',
        'Historial de actuaciones y documentos',
        'Exportación de informes y causales',
      ],
    },
  };

  const current = MODULES[activeTab];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <Briefcase className="w-6 h-6 text-blue-600" />
              <span className="text-xl font-bold text-slate-800 tracking-tight">LegalHelp<span className="text-blue-600">.cl Pro</span></span>
            </div>
            <nav className="hidden md:flex gap-6 text-sm font-medium text-slate-600">
              <a href="/" className="hover:text-blue-600">Inicio</a>
              <a href="/personas" className="hover:text-blue-600">LegalHelp Personas</a>
            </nav>
            <button onClick={() => setActiveTab("gestion")} className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">Seguimiento</button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar */}
          <aside className="lg:w-72 flex-shrink-0">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Workspace Pro</p>
                  <p className="text-xs text-slate-500">Plan profesional</p>
                </div>
              </div>
              <nav className="space-y-1">
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                      activeTab === tab.id
                        ? 'bg-blue-50 text-blue-700 font-medium border-l-2 border-blue-600'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </nav>
            </div>
            <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200">
              <p className="text-xs font-medium text-amber-800 mb-2">⚠️ Hipótesis de trabajo</p>
              <p className="text-xs text-amber-700">
                Todos los playbooks y vías procesales están marcados como pendientes de validación por un abogado. No presentarlos como verificados.
              </p>
            </div>
          </aside>

          {/* Main content */}
          <main className="flex-1">
            {activeTab === "gestion" ? <div className="bg-white rounded-2xl border p-6 shadow-sm"><TrackingPanel /></div> : <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">{current.title}</h2>
                  <p className="text-slate-600 mt-1">{current.desc}</p>
                </div>
                <button onClick={() => setActiveTab("gestion")} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                  <Zap className="w-4 h-4 mr-2" /> Nuevo caso
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {current.features.map((feature, i) => (
                  <div key={i} className="p-4 rounded-xl border border-slate-100 bg-slate-50">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 mb-3">
                      <span className="text-sm font-bold">{i + 1}</span>
                    </div>
                    <h4 className="font-bold text-slate-900 mb-2">{feature}</h4>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100">
                <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider mb-4">Cómo funciona</h3>
                <ol className="space-y-4 text-sm text-slate-600">
                  <li className="flex gap-3">
                    <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold text-xs">1</div>
                    <span>Selecciona la materia y el tipo de escrito o análisis que necesitas.</span>
                  </li>
                  <li className="flex gap-3">
                    <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold text-xs">2</div>
                    <span>Carga el expediente o redacta tu consulta con los antecedentes del caso.</span>
                  </li>
                  <li className="flex gap-3">
                    <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold text-xs">3</div>
                    <span>El sistema recupera normas de la BCN y jurisprudencia relevante para tu caso.</span>
                  </li>
                  <li className="flex gap-3">
                    <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold text-xs">4</div>
                    <span>Genera el documento o estrategia, revisa los campos pendientes y exporta.</span>
                  </li>
                </ol>
              </div>
            </div>}
          </main>
        </div>
      </div>
    </div>
  );
};