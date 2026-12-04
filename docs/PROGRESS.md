# PROGRESS.md — LegalHelp.cl v2.0

**Última actualización:** 2026-12-04  
**Rama:** `feature/legalhelp-v2`  
**Commits:** f4d7616, bf9918d, 634dfbf, 1f75829, dd2c71c, 995aa31

---

## ✅ FASE 0 — Auditoría inicial (COMPLETADA)

**Hallazgo principal:** La aplicación clasifica correctamente la materia en 16/16 casos, pero **0/16 normas son correctas** en la evaluación ciega v2.

**Causa raíz:** `/api/analyze` no inyecta normas específicas del área detectada en el prompt. El LLM cita normas al azar.

**Documentos creados:**
- `docs/AUDITORIA_INICIAL.md`
- `docs/ARCHITECTURE.md`
- `docs/IMPLEMENTATION_PLAN.md`
- `docs/PROGRESS.md` (este)

---

## ✅ FASE 1 — Estabilización del motor LLM (COMPLETADA)

### 1-A. Inyectar normas semilla en `/api/analyze` ✅
**Archivo:** `server.ts`  
**Cambio:** Después de `lineaMateriaPrompt()`, se inyectan `MATERIAS[slug].normasSemilla` en el prompt.  
**Commit:** `f4d7616`

### 1-B. Agregar "transito" a `ARTICULOS_CLAVE_POR_AREA` ✅
**Archivo:** `validadorLegalHelp.ts`  
**Cambio:** `transito: ["18290", "18287", "15231"]`.  
**Commit:** `bf9918d`

### 1-C. Extender `subsumpcion.ts` para civil y transito ✅
**Archivo:** `src/server/subsumpcion.ts`  
**Cambio:** Slots + reglas de subsunción para civil (cláusula penal CC 1535-1556, incumplimiento CC 1545-1556, prescripción CC 2514-2523, vicios ocultos CC 1854-1858, comunidad CC 2305, cobro de deuda CC 2514) y transito (multas JPL, suspensión licencia, alcoholemia, accidente, TAG vencido - L18290/L18287).  
**Commit:** `1f75829`

---

## ✅ FASE 3 — Structured Outputs y Zod (COMPLETADA)

**Archivo:** `src/server/legalSchemas.ts` (nuevo)  
**Esquemas Zod creados:** LegalCase, LegalFact, LegalIssue, LegalEvidence, LegalSource, LegalCitation, ProceduralDeadline, ProceduralStrategy, LegalArgument, CounterArgument, LegalRisk, LegalReport, LegalDraft, LLMRespuestaEstructurada.  
**Cada hecho distingue:** declarado_usuario, acreditado_documental, inferido, controvertido, desconocido.  
**Cada fundamento incluye:** idInterno, nombreNorma, articulo, versionNormativa, fechaVigenciaRelevante, fuenteOficial, fragmentoRespaldo, explicacionAplicabilidad, limitaciones, estadoVerificacion (VERIFICADO/NO_VERIFICADO/CONTROVERTIDO/INSUFICIENTE).  
**Commit:** `dd2c71c`

---

## ✅ FASE 4 — Recuperación normativa y validación de citas (COMPLETADA)

**Archivo:** `bcnLeyChile.ts`  
**Funciones agregadas:** buscarNorma(), obtenerNorma(), obtenerArticulo(), obtenerVersionHistorica(), verificarVigencia(), buscarNormasRelacionadas(), obtenerNormaAlmacenada(), listarNormasAlmacenadas().  
**Tipo NormaAlmacenada:** idOficial, numeroLey, tipo, titulo, articulos, fechaPublicacion, fechaVigencia, historialModificaciones, urlOficial, fechaRecuperacion, hashContenido, derogado, vigenteEn.  
**Caché en proceso** con hash de contenido para detección de cambios.  
**Commit:** `995aa31`

---

## 📋 FASES PENDIENTES (según MASTER PLAN §22)

| Fase | Objetivo | Estado | Notas |
|------|----------|--------|-------|
| FASE 2 | Comparación con/sin regex semánticas | Pendiente | Requiere ejecutar eval-v2-runner contra `https://legalhelp.cl/api/analyze` en producción |
| FASE 5 | Jurisprudencia y manuales procesales | Pendiente | Revisar `data/playbooks/` y `jurisprudenciaChile.ts` |
| FASE 6 | Caché y optimización de costos | Pendiente | 3 niveles de caché (fuentes, prompt, consultas) |
| FASE 7 | Página principal dos perfiles | Pendiente | HERO con dos tarjetas (abogado / persona) |
| FASE 8 | LegalHelp Personas | Pendiente | Ruta `/personas` |
| FASE 9 | LegalHelp Pro | Pendiente | Ruta `/abogados` workspace profesional |
| FASE 10 | Seguridad y despliegue | Pendiente | Auth, rate limiting, cifrado, pagos |

---

## ✅ ESTADO DE PRUEBAS

- **TypeScript:** compila sin errores (`npx tsc --noEmit`)
- **Vitest:** 21/21 pruebas pasan
- **Rama:** `feature/legalhelp-v2` (6 commits, `main` sin tocar)

---

## 🎯 PRÓXIMA ACCIÓN RECOMENDADA

Continuar con **FASE 2** (ejecutar evaluaciones comparativas contra producción para verificar que las normas semilla mejoraron el resultado de 0/16) o con **FASE 5** (revisar playbooks y jurisprudencia).

¿Qué fase te gustaría que ejecute a continuación?