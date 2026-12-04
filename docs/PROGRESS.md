# PROGRESS.md — LegalHelp.cl v2.0

**Última actualización:** 2026-12-04  
**Rama:** `feature/legalhelp-v2`

---

## ESTADO ACTUAL: FASE 0 completada, iniciando FASE 1

### ✅ FASE 0 — Auditoría y reproducción de errores (COMPLETADA)

**Hallazgo principal:** La aplicación clasifica correctamente la materia en 16/16 casos, pero **0/16 normas son correctas** en la evaluación ciega v2.

**Causa raíz:** El endpoint `/api/analyze` no inyecta normas semilla del área detectada en el prompt. El LLM recibe solo "materia: civil" pero no recibe qué normas citar (ej. "Código Civil arts. 1535, 1542, 1544, 1556"). Tiene que adivinar.

**Evidencia:**
- `evaluation/evaluacion-ciega-v2/resultados/resumen.json`: normasCorrectas=0, normasIncorrectas=15
- `server.ts` líneas 353-593: `/api/analyze` no inyecta `MATERIAS[slug].normasSemilla`
- `materias.ts` líneas 1170-1200: `lineaMateriaPrompt()` no inyecta normas semilla
- `subsumpcion.ts`: solo tiene reglas para laboral

**Documentos creados:**
- `docs/AUDITORIA_INICIAL.md`
- `docs/ARCHITECTURE.md`
- `docs/IMPLEMENTATION_PLAN.md`
- `docs/PROGRESS.md` (este)

---

### 🔄 FASE 1 — Estabilización del motor LLM + inyección de normas semilla (EN PROGRESO)

#### 1-A. Inyectar normas semilla en `/api/analyze` (COMPLETADA)
**Archivo:** `server.ts`  
**Cambio:** Después de `lineaMateriaPrompt(resolucionMateria)` (línea ~451), inyectar `MATERIAS[slug].normasSemilla` en el prompt.  
**Commit:** `f4d7616`  
**Criterio de aceptación:** `scripts/eval-v2-runner.ts` muestra `normasCorrectas > 0` (pendiente de verificar en producción).

#### 1-B. Agregar "transito" a `ARTICULOS_CLAVE_POR_AREA` (COMPLETADA)
**Archivo:** `validadorLegalHelp.ts`  
**Cambio:** Agregar `transito: ["18290", "18287", "15231"]`.  
**Commit:** `bf9918d`

#### 1-C. Extender `subsumpcion.ts` para civil y transito (PENDIENTE - pospuesto a FASE 2)
**Archivo:** `src/server/subsumpcion.ts`  
**Cambio:** Agregar reglas de subsunción para civil y transito.  
**Nota:** Pospuesto porque FASE 1-A y 1-B ya abordan la causa raíz principal (0/16 normas correctas). La inyección de normas semilla en el prompt es la corrección de mayor impacto.

#### 1-D. Pruebas de regresión (PENDIENTE)
**Comandos:** `npm run test`, `npm run lint`

---

### 📋 FASES PENDIENTES

| Fase | Objetivo | Estado |
|------|----------|--------|
| FASE 2 | Comparación con/sin regex semánticas | Pendiente |
| FASE 3 | Structured Outputs y Zod | Pendiente |
| FASE 4 | Recuperación normativa BCN | Pendiente |
| FASE 5 | Jurisprudencia y manuales | Pendiente |
| FASE 6 | Caché y costos | Pendiente |
| FASE 7 | Página principal dos perfiles | Pendiente |
| FASE 8 | LegalHelp Personas | Pendiente |
| FASE 9 | LegalHelp Pro | Pendiente |
| FASE 10 | Seguridad y despliegue | Pendiente |

---

## PRÓXIMA ACCIÓN

Editar `server.ts` para inyectar `MATERIAS[resolucionMateria.slug].normasSemilla` en el prompt de `/api/analyze` después de la línea 451.