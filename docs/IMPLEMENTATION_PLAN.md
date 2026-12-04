# IMPLEMENTATION_PLAN.md — LegalHelp.cl v2.0

**Fecha:** 2026-12-04  
**Rama:** `feature/legalhelp-v2`  
**Estado:** FASE 0 completada (auditoría), iniciando FASE 1

---

## 1. ORDEN DE EJECUCIÓN (según MASTER PLAN §22)

| Fase | Objetivo | Estado |
|------|----------|--------|
| FASE 0 | Auditoría y reproducción de errores | ✅ Completa |
| FASE 1 | Estabilización del motor LLM + inyección de normas semilla | 🔄 En progreso |
| FASE 2 | Comparación con y sin regex semánticas | Pendiente |
| FASE 3 | Structured Outputs y Zod | Pendiente |
| FASE 4 | Recuperación normativa y validación de citas | Pendiente |
| FASE 5 | Jurisprudencia y manuales procesales | Pendiente |
| FASE 6 | Caché y optimización de costos | Pendiente |
| FASE 7 | Nueva página principal y selección de perfil | Pendiente |
| FASE 8 | LegalHelp Personas | Pendiente |
| FASE 9 | LegalHelp Pro | Pendiente |
| FASE 10 | Seguridad, evaluaciones y despliegue | Pendiente |

---

## 2. FASE 1 — ESTABILIZACIÓN DEL MOTOR LLM Y NORMAS SEMILLA

### 1-A. Inyectar normas semilla en `/api/analyze`

**Problema:** El endpoint `/api/analyze` no le dice al LLM qué normas citar para el área detectada. El LLM cita normas al azar → 0/16 correctas en evaluación v2.

**Cambio:** `server.ts`, después de `lineaMateriaPrompt(resolucionMateria)` (línea ~451), inyectar `MATERIAS[slug].normasSemilla` en el prompt.

**Archivos afectados:** `server.ts`

**Criterio de aceptación:** Al ejecutar `scripts/eval-v2-runner.ts`, `normasCorrectas` debe ser > 0.

---

### 1-B. Agregar "transito" a `ARTICULOS_CLAVE_POR_AREA`

**Problema:** `validadorLegalHelp.ts` no tiene entrada para "transito", por lo que los casos de JPL/multas no se validan contra artículos clave esperados.

**Cambio:** Agregar entrada `transito: ["18290", "18287", "15231"]` en `ARTICULOS_CLAVE_POR_AREA`.

**Archivos afectados:** `validadorLegalHelp.ts`

---

### 1-C. Extender `subsumpcion.ts` para civil y transito

**Problema:** `aplicarSubsuncion()` solo tiene reglas para laboral. Civil y transito no reciben hipótesis de subsunción determinista.

**Cambio:** Agregar reglas de subsunción para:
- Civil: cláusula penal, incumplimiento de contrato, prescripción extintiva, vicios ocultos, comunidad de bienes
- Transito: prescripción de multas JPL, apelación de sentencia JPL, alcoholemia, suspensión de licencia

**Archivos afectados:** `src/server/subsumpcion.ts`

---

### 1-D. Ejecutar pruebas de regresión

**Comando:** `npm run test` (vitest) y `npm run lint` (tsc --noEmit)

**Archivos de prueba:** `evaluation/nucleo/cases.jsonl`, `scripts/eval-gate.ts`

---

## 3. FASE 2 — COMPARACIÓN CON Y SIN REGEX SEMÁNTICAS

**Objetivo:** Validar que desactivar regex semánticas (que interpretan intenciones, estrategias, hechos complejos) y usar solo LLM para razonamiento no degrade la calidad.

**Comparativas:**
- A. Pipeline actual + Gemini (baseline)
- B. Pipeline sin regex semánticas + Gemini
- C. Pipeline actual + modelo alternativo
- D. Pipeline nuevo + modelo alternativo

**Métricas:** Clasificación de materia, extracción de hechos, recuperación normativa, exactitud de plazos, calidad de argumentación, costo, latencia.

**Archivos:** `scripts/eval-blind-runner.ts`, `scripts/eval-hibrido-local.ts`

---

## 4. FASE 3 — STRUCTURED OUTPUTS Y ZOD

**Objetivo:** Revisar `src/server/caso.schema.ts` y crear esquemas Zod para todas las salidas del LLM.

**Esquemas a crear:** LegalCase, LegalFact, LegalIssue, LegalEvidence, LegalSource, LegalCitation, ProceduralDeadline, ProceduralStrategy, LegalArgument, CounterArgument, LegalRisk, LegalReport, LegalDraft.

**Regla:** No migrar a Python/Pydantic. Usar Zod + JSON Schema en TypeScript.

**Archivos:** `src/server/caso.schema.ts`, `src/server/extraerCaso.ts`, `src/server/materiaLLM.ts`

---

## 5. FASE 4 — RECUPERACIÓN NORMATIVA Y VALIDACIÓN DE CITAS

**Objetivo:** Implementar `buscarNorma()`, `obtenerNorma()`, `obtenerArticulo()`, `obtenerVersionHistorica()`, `verificarVigencia()`, `buscarNormasRelacionadas()` sobre BCN Ley Chile.

**Cada norma almacenada debe conservar:** ID oficial, número de ley, título, artículos, fecha de publicación, fecha de vigencia, historial, URL oficial, fecha de recuperación, hash del contenido.

**Archivos:** `bcnLeyChile.ts` (auditar y expandir)

---

## 6. FASE 5 — JURISPRUDENCIA Y MANUALES PROCESALES

**Objetivo:** Integrar fuentes autorizadas (Corte Suprema, Cortes de Apelaciones, PJUD, TC, DT, CGR) y crear manuales de práctica forense.

**Prioridad de manuales:** 1. Juicio ejecutivo, 2. Juicio ordinario civil, 3. Cobranza, 4. Prescripción, 5. Embargos, 6. Tercerías, 7. Arrendamiento, 8. Laboral, 9. Familia, 10. Consumidor, 11. Policía local, 12. Recursos, 13. Administrativo, 14. Constitucional, 15. Penal.

**Archivos:** `data/playbooks/`, `jurisprudenciaChile.ts`

---

## 7. FASE 6 — CACHÉ Y OPTIMIZACIÓN DE COSTOS

**Tres niveles:**
1. Fuentes jurídicas (legislación, jurisprudencia, protocolos versionados)
2. Prompt caching (instrucciones sistema, metodología, esquemas)
3. Consultas generales verificadas

**Métricas:** Cache hit rate, tokens entrada/salida, costo por consulta, latencia.

---

## 8. FASES 7-10 — PRODUCTO Y DESPLIEGUE

- FASE 7: Página principal con dos perfiles (abogado / persona)
- FASE 8: LegalHelp Personas (`/personas`)
- FASE 9: LegalHelp Pro (`/abogados`) con workspace profesional
- FASE 10: Seguridad, evaluaciones, preparación de despliegue

---

## 9. CRITERIOS DE ACEPTACIÓN GLOBALES

- Compilación correcta (`npm run lint` sin errores)
- Pruebas existentes sin regresiones injustificadas
- Mejora demostrable del razonamiento jurídico
- Reducción de errores de fundamentación normativa
- Fuentes oficiales verificables
- Manejo explícito de incertidumbre
- Control de costos
- Ausencia de degradación silenciosa
- Seguridad de expedientes
- Funcionamiento de pagos
- Página principal con ambos perfiles
- SEO existente preservado
- Documentación actualizada

---

## 10. DOCUMENTOS A CREAR

| Archivo | Propósito | Estado |
|---------|-----------|--------|
| `docs/AUDITORIA_INICIAL.md` | Hallazgos FASE 0 | ✅ Creado |
| `docs/ARCHITECTURE.md` | Arquitectura actual | ✅ Creado |
| `docs/IMPLEMENTATION_PLAN.md` | Este plan | ✅ Creado |
| `docs/PROGRESS.md` | Progreso por fase | Pendiente |
| `docs/EVALUATION_RESULTS.md` | Resultados eval | Pendiente |
| `docs/SECURITY_REVIEW.md` | Revisión seguridad | Pendiente |
| `docs/COST_ANALYSIS.md` | Análisis costos | Pendiente |

---

## 11. PROCEDIMIENTO DE ROLLBACK

1. No modificar `main` directamente.
2. Trabajar en `feature/legalhelp-v2`.
3. Cada fase = commit independiente.
4. Si una fase degrada calidad: `git revert <commit>` o `git checkout main` + `git branch -D feature/legalhelp-v2`.
5. Los scripts de evaluación v2 permiten medir antes y después.

---

## 12. PRÓXIMA ACCIÓN INMEDIATA

Ejecutar FASE 1-A: inyectar normas semilla en `server.ts` para el endpoint `/api/analyze`, y verificar con `scripts/eval-v2-runner.ts` que `normasCorrectas` mejora de 0.