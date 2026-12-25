// HomePage.tsx — FASE 7: Nueva página principal con dos perfiles de usuario.
// Diseño profesional, minimalista, estilo SaaS premium, mobile-first.
import React from 'react';
import { Scale, ShieldCheck, Briefcase, Users, FileText, Clock, Zap, Target } from 'lucide-react';

interface HomePageProps {}

export const HomePage: React.FC<HomePageProps> = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <Scale className="w-6 h-6 text-blue-600" />
              <span className="text-xl font-bold text-slate-800 tracking-tight">LegalHelp<span className="text-blue-600">.cl</span></span>
            </div>
            <nav className="hidden md:flex gap-6 text-sm font-medium text-slate-600">
              <a href="/" className="text-blue-600 hover:text-blue-700">Inicio</a>
              <a href="/personas" className="hover:text-blue-600">Soy persona</a>
              <a href="/abogados" className="hover:text-blue-600">Soy abogado</a>
              <a href="/datos" className="hover:text-blue-600">Protección de datos</a>
              <a href="/monitor-judicial" className="hover:text-blue-600">Monitor judicial</a>
            </nav>
            <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              Acceder
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4"><a href="/monitor-judicial" className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800 hover:bg-blue-100">Monitor judicial · Revisa tus notificaciones PJUD <span aria-hidden="true">→</span></a></div>
      {/* Hero */}
      <section className="relative bg-white py-20 sm:py-28 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-6 uppercase tracking-wider">
              <span className="relative -px-1">Inteligencia jurídica para Chile</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-slate-900 mb-6 tracking-tight leading-tight">
              Inteligencia jurídica para<span className="block text-blue-600"> Chile</span>
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed">
              Analiza casos, consulta legislación chilena y encuentra orientación jurídica fundamentada en
              fuentes verificables. Sin tecnicismos innecesarios, con cita de normas oficiales.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => window.location.href = '/personas'}
                className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-xl text-lg font-medium transition-colors shadow-lg hover:shadow-xl transform hover:-translate-y-1 flex flex-col items-center gap-2"
              >
                <Users className="w-6 h-6" />
                <span>Analiza tu caso gratis</span>
              </button>
              <button
                onClick={() => window.location.href = '/abogados'}
                className="border-2 border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white px-8 py-4 rounded-xl text-lg font-medium transition-colors flex flex-col items-center gap-2"
              >
                <Briefcase className="w-6 h-6" />
                <span>Soy abogado</span>
              </button>
            </div>
          </div>
        </div>

        {/* Decorative grid */}
        <div className="absolute inset-0 -z-10 opacity-10">
          <div className="relative h-full w-full">
            {[...Array(20)].map((_, i) => (
              <div key={i} className="absolute bg-blue-100 rounded-full opacity-50" style={{
                top: Math.random() * 100,
                left: Math.random() * 100,
                width: Math.random() * 80 + 40,
                height: Math.random() * 80 + 40,
              }} />
            ))}
          </div>
        </div>
      </section>

      {/* Sección: Qué ofrece LegalHelp */}
      <section className="py-20 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">Legislación chilena verificable</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">Cada análisis cita artículos de la Biblioteca del Congreso Nacional (BCN) y fallos de la Corte Suprema con URL oficial.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={<ShieldCheck className="w-6 h-6" />}
              title="Citas verificadas contra BCN"
              description="Cada artículo citado se contrasta con el XML oficial de Ley Chile. Si no se puede verificar, se marca con [VERIFICAR]."
            />
            <FeatureCard
              icon={<FileText className="w-6 h-6" />}
              title="Jurisprudencia con fuentes"
              description="Fallos rectores de la Corte Suprema con rol y fecha, para fundamentar tu estrategia procesal."
            />
            <FeatureCard
              icon={<Clock className="w-6 h-6" />}
              title="Plazos judiciales calculados"
              description="Motor determinista de plazos procesales chilenos con feriados y días hábiles. No estimaciones del LLM."
            />
          </div>
        </div>
      </section>

      {/* Sección: Dos perfiles */}
      <section className="py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">Dos formas de usar LegalHelp</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">El mismo motor jurídico, dos experiencias adaptadas a tu perfil.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-12">
            {/* Tarjeta 1: Persona */}
            <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow group">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 group-hover:bg-blue-100 transition-colors">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Soy persona o cliente</h3>
              </div>
              <p className="text-slate-600 mb-6">
                Comprende tu situación legal, conoce tus derechos y descubre los pasos que puedes seguir.
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Zap className="w-4 h-4 text-blue-500 mt-0.5" />
                  <span>Consulta jurídica conversacional</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Zap className="w-4 h-4 text-blue-500 mt-0.5" />
                  <span>Explicación de derechos y obligaciones</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Zap className="w-4 h-4 text-blue-500 mt-0.5" />
                  <span>Análisis de demandas y notificaciones</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Zap className="w-4 h-4 text-blue-500 mt-0.5" />
                  <span>Identificación de antecedentes faltantes</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Zap className="w-4 h-4 text-blue-500 mt-0.5" />
                  <span>Checklist de próximos pasos</span>
                </li>
              </ul>
              <button
                onClick={() => window.location.href = '/personas'}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-xl font-medium transition-colors"
              >
                Analizar mi caso gratis
              </button>
            </div>

            {/* Tarjeta 2: Abogado */}
            <div className="bg-white p-8 rounded-2xl border-2 border-blue-600 shadow-sm hover:shadow-md transition-all group">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white group-hover:bg-blue-700 transition-colors">
                  <Briefcase className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Soy abogado</h3>
              </div>
              <p className="text-slate-600 mb-6">
                Herramientas profesionales para investigar, analizar expedientes, preparar estrategias y redactar documentos jurídicos.
              </p>
              <ul className="space-y-3 mb-8">
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Target className="w-4 h-4 text-blue-600 mt-0.5" />
                  <span>Investigación jurídica con fuentes oficiales</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Target className="w-4 h-4 text-blue-600 mt-0.5" />
                  <span>Análisis de expedientes completos</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Target className="w-4 h-4 text-blue-600 mt-0.5" />
                  <span>Teoría del caso y matriz de pruebas</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Target className="w-4 h-4 text-blue-600 mt-0.5" />
                  <span>Generación y revisión de escritos</span>
                </li>
                <li className="flex items-start gap-2 text-sm text-slate-600">
                  <Target className="w-4 h-4 text-blue-600 mt-0.5" />
                  <span>Abogado Contrario (análisis adversarial)</span>
                </li>
              </ul>
              <button
                onClick={() => window.location.href = '/abogados'}
                className="w-full border-2 border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white py-3 rounded-xl font-medium transition-colors"
              >
                Acceder a LegalHelp Pro
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Sección: Confianza */}
      <section className="py-16 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 text-center">
            <TrustStat number="+86" label="Páginas SEO indexadas" />
            <TrustStat number="7" label="Materias jurídicas cubiertas" />
            <TrustStat number="100%" label="Citas con URL oficial BCN" />
            <TrustStat number="0" label="Garantías de resultado" />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <Scale className="w-5 h-5 text-blue-600" />
              <span className="text-lg font-bold text-slate-800">LegalHelp<span className="text-blue-600">.cl</span></span>
            </div>
            <p className="text-xs text-slate-500">
              Orientación generada por IA adaptada a la legislación chilena. No constituye asesoría legal ni reemplaza el patrocinio de un abogado habilitado (Ley 18.120).
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
}

function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <div className="p-6 rounded-xl border border-slate-100 bg-white hover:border-blue-200 transition-colors">
      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 mb-4">
        {icon}
      </div>
      <h4 className="font-bold text-slate-900 mb-2">{title}</h4>
      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
    </div>
  );
}

interface TrustStatProps {
  number: string;
  label: string;
}

function TrustStat({ number, label }: TrustStatProps) {
  return (
    <div>
      <div className="text-2xl font-bold text-blue-600">{number}</div>
      <div className="text-xs text-slate-500 mt-1">{label}</div>
    </div>
  );
}