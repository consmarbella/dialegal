# PROGRESS.md — LegalHelp.cl v2.0

**Última actualización:** 2026-12-04  
**Rama:** `feature/legalhelp-v2`  
**Commits:** f4d7616, bf9918d, 634dfbf, 1f75829, dd2c71c, 995aa31, 5ff6b4b, efb5132, 0db6b75, a1d5bfd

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
**Commit:** `f4d7616`

### 1-B. Agregar "transito" a `ARTICULOS_CLAVE_POR_AREA` ✅
**Archivo:** `validadorLegalHelp.ts`  
**Commit:** `bf9918d`

### 1-C. Extender `subsumpcion.ts` para civil y transito ✅
**Archivo:** `src/server/subsumpcion.ts`  
**Commit:** `1f75829`

---

## ✅ FASE 3 — Structured Outputs y Zod (COMPLETADA)

**Archivo:** `src/server/legalSchemas.ts`  
**Esquemas Zod:** LegalCase, LegalFact, LegalIssue, LegalEvidence, LegalSource, LegalCitation, ProceduralDeadline, ProceduralStrategy, LegalArgument, CounterArgument, LegalRisk, LegalReport, LegalDraft, LLMRespuestaEstructurada.  
**Commit:** `dd2c71c`

---

## ✅ FASE 4 — Recuperación normativa y validación de citas (COMPLETADA)

**Archivo:** `bcnLeyChile.ts`  
**Funciones:** buscarNorma(), obtenerNorma(), obtenerArticulo(), obtenerVersionHistorica(), verificarVigencia(), buscarNormasRelacionadas(), obtenerNormaAlmacenada(), listarNormasAlmacenadas().  
**Tipo NormaAlmacenada:** idOficial, numeroLey, tipo, titulo, articulos, fechaPublicacion, fechaVigencia, historialModificaciones, urlOficial, fechaRecuperacion, hashContenido, derogado, vigenteEn.  
**Commit:** `995aa31`

---

## ✅ FASE 5 — Playbooks procesales y manuales (COMPLETADA)

**10 playbooks creados:** civil-demandado-inicio, laboral-demandante-inicio, familia-demandante-inicio, transito-demandante-inicio, civil-demandado-defensa, familia-demandado-defensa, penal-imputado-defensa (actualizado), administrativo-demandado-defensa, constitucional-demandado-defensa, administrativo-demandante-inicio.  
**Commit:** `5ff6b4b`

---

## ✅ FASE 6 — Caché de 3 niveles (COMPLETADA)

**Archivo:** `src/server/legalCache.ts`  
**Niveles:** NIVEL 1 (fuentes jurídicas, TTL 24h), NIVEL 2 (prompt caching, TTL 6h), NIVEL 3 (consultas generales, TTL 1h).  
**Funciones:** cacheNivel1Get/Set, cacheNivel2Get/Set, cacheNivel3Get/Set, cachedFetch, getCacheStats, clearAllCaches, cacheKey.  
**Commit:** `efb5132`

---

## ✅ FASE 7-9 — Nueva página principal y dos perfiles (COMPLETADA)

**HomePage:** / — Hero con dos tarjetas (persona / abogado), features, stats  
**PersonasPage:** /personas — interfaz para personas naturales  
**ProPage:** /abogados — workspace profesional con 6 módulos  
**App.tsx:** routing por pathname  
**Commit:** `0db6b75`

---

## ✅ FASE 10 — Seguridad y privacidad (COMPLETADA)

**Archivo:** `src/server/security.ts`  
**Medidas:** validación de archivos, detección de prompt injection, sanitización XSS, protección SSRF, registro de accesos sin datos confidenciales, hash de identificadores, verificación de API keys no expuestas.  
**Integración:** /api/analyze valida archivos y detecta inyección, registra accesos.  
**Commit:** `a1d5bfd`

---

## 🔄 FASE 2 — Comparación con/sin regex semánticas (PENDIENTE)

**Objetivo:** Crear framework de comparación para validar que desactivar regex semánticas no degrada calidad.

**Comparativas planificadas:**
- A. Pipeline actual + Gemini (baseline)
- B. Pipeline sin regex semánticas + Gemini
- C. Pipeline actual + modelo alternativo
- D. Pipeline nuevo + modelo alternativo

**Métricas:** Clasificación de materia, extracción de hechos, recuperación normativa, exactitud de plazos, calidad de argumentación, costo, latencia.

**Archivos a crear:** `scripts/eval-comparativa.ts`

---

## 📋 ESTADO DE PRUEBAS

- **TypeScript:** compila sin errores (`npx tsc --noEmit`)
- **Vitest:** 21/21 pruebas pasan
- **Rama:** `feature/legalhelp-v2` (10 commits, `main` sin tocar)

---

## 🎯 PRÓXIMA ACCIÓN RECOMENDADA

Continuar con **FASE 2** (crear script de comparación evaluativa) para medir el impacto de los cambios realizados.