# ARCHITECTURE.md — LegalHelp.cl (v2.0)

**Fecha:** 2026-12-04  
**Rama:** `feature/legalhelp-v2`

---

## 1. VISIÓN GENERAL

LegalHelp.cl es una plataforma jurídica chilena con dos productos sobre el mismo motor:

| Producto | Perfil | Ruta | Valor |
|----------|--------|------|-------|
| LegalHelp Personas | Ciudadano / PYME | `/personas` | Orientación jurídica, comprensión de derechos, próximos pasos |
| LegalHelp Pro | Abogado litigante | `/abogados` | Copiloto profesional, análisis de expedientes, generación de escritos |

Ambos comparten el **motor jurídico determinista + LLM** y la misma infraestructura (Vercel, Express, React, Gemini, PostgreSQL).

---

## 2. STACK TECNOLÓGICO

### Frontend
- **React 19** + **Vite 6** — SPA con SSR estático para páginas SEO
- **Tailwind CSS 4** — Estilos
- **Framer Motion** — Animaciones
- **Lucide React** — Iconos

### Backend (servidor)
- **Node.js 24** + **Express 4** — API y SSR
- **TypeScript 5.8** — Lenguaje
- **esbuild** — Bundling para producción (`dist/server.cjs`)

### Despliegue
- **Vercel** — Hosting, funciones serverless, redirects 301/308
- **vercel.json** — Configuración de rutas, encabezados de seguridad, trailing slash

### Base de datos
- **PostgreSQL** (driver `pg` 8.23) — Órdenes de pago, índice de leyes, usuarios (pendiente)
- **Order store** (`src/lib/orderStore.ts`) — Persistencia de órdenes MercadoPago

### IA / LLM
- **Google Gemini** (`@google/genai` 2.4.0) — Múltiples API keys con fallback de cuota diaria
- **Cadena de modelos** (`llmEngine.ts`) — 10 modelos flash/lite en orden de prioridad
- **Grounding opcional** — `googleSearch` para exigir búsqueda web en respuestas

### Pagos
- **MercadoPago** (`mercadopago` 3.2.1) — Dictamen técnico $19.990 CLP

### Scraping / Extracción
- **Playwright 1.63** + **Puppeteer-extra stealth** — Extracción de BCN Ley Chile, jurisprudencia, OJV
- **mammoth** — Extracción de texto de .docx
- **mailparser** / **imap** — Procesamiento de correo

### Validación jurídica
- **Zod 4.6** — Validación de esquemas estructurados
- **Regex deterministas** — Clasificación de materia, extracción de hechos, subsunción

---

## 3. ARQUITECTURA DEL MOTOR JURÍDICO

### 3.1. Flujo de análisis (`/api/analyze`)

```
1. Recepción del relato (userStory + documentText + files)
   ↓
2. Clasificación de materia (materias.ts + materiaDecision.ts)
   - Señales deterministas (regex + ventana + negación)
   - Términos ambiguos desambiguados por oración
   - Corpus BM25 como desempate (solo si señales se abstienen)
   - Respaldo LLM (materiaLLM.ts) solo si duda/empata
   ↓
3. Verificación BCN (bcnLeyChile.ts)
   - Solo si el usuario ya cita normas en su relato
   - Canal obtxml de Ley Chile (sin API key)
   ↓
4. Generación con Gemini
   - SYSTEM_INSTRUCTION_ABOGADO o SYSTEM_INSTRUCTION_PERSONA
   - temperature 0.2
   - Sin inyección de normas específicas del área (GAP IDENTIFICADO en FASE 0)
   ↓
5. Verificación BCN post-generación
   - Contrasta artículos citados en el análisis vs XML oficial
   ↓
6. Entrega con pie de verificación
```

### 3.2. Flujo de redacción (`/api/legalhelp/draft`)

```
1. Pipeline previo (pipelineLegalHelp.ts)
   - Jerga → materia → slots → subsunción (subsumpcion.ts)
   ↓
2. Extracción local (extractorChile.ts)
   - Hechos, derecho, petitorio, normas, montos, fechas, RUT
   ↓
3. Ensamblado de prompt (ensambladorPrompt.ts + playbooks)
   - Playbook Procesal (Materia + Rol + Etapa)
   ↓
4. BCN pre + jurisprudencia
   ↓
5. Generación con Gemini (llmEngine.ts)
   - SYSTEM_PROMPT_LEGALHELP
   - Grounding opcional (PREMIUM_GROUNDING_ENABLED)
   ↓
6. Validación post-generación
   - validadorLegalHelp.ts (estructura judicial, artículos, roles, montos)
   - validadorInforme.ts (hallazgos bloqueantes)
   - lintTactico.ts / lintTacticoLegalHelp.ts (Ley Bustos, feriado, postura)
   ↓
7. Entrega con trazabilidad
```

---

## 4. MÓDULOS CLAVE

### 4.1. Clasificación de materia
- `materias.ts` — Registro de 7 materias (civil, laboral, familia, penal, administrativo, constitucional, transito)
- `materiaDecision.ts` — `decidirMateria()` (determinista) y `decidirMateriaHibrida()` (con respaldo LLM)
- `materiaCorpus.ts` — BM25 sobre `data/corpus-full/<slug>.json` para desempate

### 4.2. Verificación normativa
- `bcnLeyChile.ts` — Canal obtxml de Ley Chile, caché 24h, límite 300 consultas/día
- `NORMA_IDS` — Semilla de ~40 leyes con `idNorma` verificado contra XML oficial
- `LEY_EXTRA` — Leyes resueltas por número sin canal genérico

### 4.3. Subsunción y hechos
- `subsumpcion.ts` — Slots tipificados + hipótesis de subsunción (solo laboral actualmente)
- `extractorChile.ts` — Extracción determinista de secciones, normas, montos, fechas, RUT

### 4.4. Plazos
- `plazosChile.ts` — Motor determinista de plazos procesales (civil, familia, transito)
- CPC arts. 258/259, Ley 18.101, Ley 18.287, feriados chilenos

### 4.5. Jurisprudencia
- `jurisprudenciaChile.ts` — Recuperación determinista sobre corpus ingestado

### 4.6. LLM Engine
- `llmEngine.ts` — `generateWithFallback()` con cadena de modelos, pausa por cuota, reintentos, grounding exigido

---

## 5. GAPS IDENTIFICADOS (FASE 0)

| Gap | Descripción | Impacto |
|-----|-------------|---------|
| G-01 | `/api/analyze` no inyecta normas semilla del área en el prompt | El LLM cita normas incorrectas (0/16 correctas en eval v2) |
| G-02 | `subsumpcion.ts` solo tiene reglas para laboral | Civil y transito no reciben hipótesis de subsunción determinista |
| G-03 | `validadorLegalHelp.ts` no tiene `ARTICULOS_CLAVE_POR_AREA` para "transito" | Validación incompleta para casos de JPL/multas |
| G-04 | `lineaMateriaPrompt()` no inyecta `normasSemilla` | El prompt solo dice la materia, no qué normas citar |

---

## 6. DIRECTORIOS DE DATOS

```
data/
├── corpus-full/          → 8 archivos JSON (civil, laboral, familia, penal, administrativo, constitucional, transito, transversal)
├── playbooks/            → 8 playbooks procesales (civil, laboral, familia, penal, administrativo, constitucional, transito)
├── redirects.ts          → 653+ redirecciones 301
├── seoPages.ts           → Páginas SEO originales
├── seoPagesExtra.ts      → 4 hubs de tránsito/TAG
├── seoPagesBatch2.ts     → Páginas adicionales
├── tribunales.ts         → COMUNAS_RM (juzgados de policía local de RM)
├── calculators.ts        → Calculadoras legales
└── chileanLegalData.ts   → Datos legales chilenos
```

---

## 7. CONVENIOS DE RAMA

- `main` — Producción estable. **No se modifica directamente.**
- `feature/legalhelp-v2` — Desarrollo de la v2.0. Todas las fases del MASTER PLAN se ejecutan aquí.
- Cada fase tiene commit independiente, pruebas de regresión y procedimiento de rollback.

---

## 8. DOCUMENTACIÓN RELACIONADA

- `docs/AUDITORIA_INICIAL.md` — Hallazgos de FASE 0 (causa raíz del deterioro de calidad)
- `docs/IMPLEMENTATION_PLAN.md` — Plan detallado por fases
- `docs/PROGRESS.md` — Progreso actualizado después de cada fase
- `docs/EVALUATION_RESULTS.md` — Resultados de evaluaciones
- `docs/SECURITY_REVIEW.md` — Revisión de seguridad
- `docs/COST_ANALYSIS.md` — Análisis de costos de LLM
