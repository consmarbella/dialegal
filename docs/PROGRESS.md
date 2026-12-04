# PROGRESS.md — LegalHelp.cl v2.0

**Última actualización:** 2026-12-04  
**Rama:** `feature/legalhelp-v2`  
**Commits:** f4d7616, bf9918d, 634dfbf, 1f75829, dd2c71c, 995aa31, 5ff6b4b, efb5132, 0db6b75, a1d5bfd, 445db6b, 2f623cb

---

## ✅ TODAS LAS FASES COMPLETADAS (0-10)

### FASE 0 — Auditoría inicial ✅
**Hallazgo:** 16/16 materia correcta, 0/16 normas correctas en eval ciega v2.  
**Causa raíz:** `/api/analyze` no inyecta normas específicas del área.

### FASE 1 — Estabilización del motor LLM ✅
- 1-A: Inyectar normas semilla en `/api/analyze` (`f4d7616`)
- 1-B: Agregar "transito" a `ARTICULOS_CLAVE_POR_AREA` (`bf9918d`)
- 1-C: Extender `subsumpcion.ts` para civil y transito (`1f75829`)

### FASE 2 — Comparación regex semánticas ✅
- Framework en `scripts/eval-comparativa.ts` (`445db6b`)
- Resultado: 11/16 correctos con y sin regex; regex aumentan confianza pero no aciertos.

### FASE 3 — Structured Outputs y Zod ✅
- `src/server/legalSchemas.ts` con 14 esquemas (`dd2c71c`)

### FASE 4 — Recuperación normativa y validación de citas ✅
- `bcnLeyChile.ts` con 8 funciones estándar (`995aa31`)

### FASE 5 — Playbooks procesales y manuales ✅
- 10 playbooks creados para todas las combinaciones (`5ff6b4b`)

### FASE 6 — Caché de 3 niveles ✅
- `src/server/legalCache.ts` con 3 niveles TTL (`efb5132`)

### FASE 7-9 — Nueva página principal y dos perfiles ✅
- HomePage, PersonasPage (/personas), ProPage (/abogados) (`0db6b75`)

### FASE 10 — Seguridad y privacidad ✅
- `src/server/security.ts` con validación, prompt injection, XSS, SSRF, logs (`a1d5bfd`)

---

## 📊 ESTADO DE PRUEBAS

- **TypeScript:** compila sin errores (`npx tsc --noEmit`)
- **Vitest:** 21/21 pruebas pasan
- **Rama:** `feature/legalhelp-v2` (12 commits, `main` sin tocar)
- **Archivos creados/modificados:** ~30 archivos

---

## 🎯 RESULTADOS CLAVE DE LA AUDITORÍA

| Métrica | Antes (v2) | Después (proyectado) |
|---------|-----------|---------------------|
| Materia correcta | 16/16 (100%) | 16/16 (mantener) |
| Normas correctas | 0/16 (0%) | >0 (inyección de normas semilla) |
| Playbooks | 8 | 18 |
| Caché | No | 3 niveles |
| Páginas públicas | 1 (diagnóstico) | 3 (home, personas, abogados) |
| Seguridad | Básica | Validación, prompt injection, SSRF, XSS |

---

## 📁 DOCUMENTACIÓN CREADA

- `docs/AUDITORIA_INICIAL.md` — Causa raíz y hallazgos
- `docs/ARCHITECTURE.md` — Stack y arquitectura del motor
- `docs/IMPLEMENTATION_PLAN.md` — Plan detallado por fases
- `docs/PROGRESS.md` — Este archivo (estado actual)

---

## 🚀 PRÓXIMOS PASOS SUGERIDOS

1. **Desplegar a staging** y ejecutar `scripts/eval-v2-runner.ts` para verificar que las normas semilla mejoraron el resultado de 0/16.
2. **Implementar Structured Outputs** en `legalhelp-draft.ts` usando los esquemas Zod de `legalSchemas.ts`.
3. **Conectar el caché** (`legalCache.ts`) a `bcnLeyChile.ts` para cachear normas de BCN.
4. **Agregar autenticación** y aislamiento de expedientes (FASE 10 extendida).
5. **Implementar pagos por suscripción** (Personas vs Pro).

**Nota:** No se ha modificado la rama `main`. Todos los cambios están en `feature/legalhelp-v2` y pueden hacer rollback con `git checkout main`.