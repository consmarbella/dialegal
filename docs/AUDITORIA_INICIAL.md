# AUDITORÍA INICIAL — LegalHelp.cl (FASE 0 del MASTER PLAN)

**Fecha:** 2026-12-04  
**Rama:** `feature/legalhelp-v2`  
**Repositorio:** `consmarbella/dialegal` → carpeta `dialegal_review/`  
**Producto:** LegalHelp.cl

---

## 1. RESUMEN EJECUTIVO

La aplicación **clasifica correctamente la materia en 16/16 casos**, pero **el análisis jurídico es incorrecto en 15/16 casos** y **ninguna norma citada es correcta (0/16 normas correctas)**.

**Causa raíz:** El endpoint de análisis gratuito (`/api/analyze`) no inyecta contexto normativo específico del área detectada en el prompt. El LLM recibe solo la materia (ej. "civil") pero no recibe qué normas citar (ej. "Código Civil, Arts. 1535, 1542, 1544, 1556"). Tiene que adivinar, y cita normas incorrectas.

---

## 2. EVIDENCIA DE LA EVALUACIÓN CIEGA v2

### Archivos de referencia

| Archivo | Contenido |
|---------|-----------|
| `evaluation/evaluacion-ciega-v2/casos-referencia.json` | 16 casos con relatos escritos a mano, área esperada y normas esperadas |
| `evaluation/evaluacion-ciega-v2/resultados/resumen.json` | Resultado de la evaluación |
| `evaluation/evaluacion-ciega-v2/resultados/resultados.json` | Detalle por caso |
| `evaluation/evaluacion-ciega-v2/resultados/reporte_piloto.md` | Reporte legible |
| `scripts/eval-v2-runner.ts` | Script que ejecuta la evaluación contra `https://legalhelp.cl/api/analyze` |
| `scripts/eval-v2-relatos.ts` | Generador de los casos de referencia |

### Resultados v2

```
Total casos: 16
Correcto: 0
Correcto con ajustes: 1
Incorrecto: 15

Materia correcta: 16/16 ✅
Materia incorrecta: 0/16

Normas correctas: 0/16 ❌
Normas compatibles: 0/16
Normas incorrectas: 15/16
```

### Comparación con v1 (evaluación previa)

| Métrica | v1 | v2 |
|---------|----|----|
| Total | 17 | 16 |
| Correcto | 0 | 0 |
| Correcto con ajustes | 15 | 1 |
| Incorrecto | 2 | 15 |
| Materia correcta | 17/17 | 16/16 |

**Observación:** La v1 no medía "normasCorrectas" explícitamente. La v2 sí lo mide y revela que **0 normas son correctas**. La calidad del análisis jurídico se ha deteriorado drásticamente.

---

## 3. CAUSA RAÍZ IDENTIFICADA

### 3.1. `/api/analyze` no inyecta normas específicas del área

El endpoint `/api/analyze` (línea 353 de `server.ts`) construye el prompt así:

1. `lineaMateriaPrompt(resolucionMateria)` — dice **qué materia gobierna**, pero **no dice qué normas citar**.
2. `verificarCitasBCN([combinedText])` — solo verifica normas que el **texto del usuario ya cita**. Es verificación, no recuperación normativa.
3. `SYSTEM_INSTRUCTION_ABOGADO` / `SYSTEM_INSTRUCTION_PERSONA` — instrucciones genéricas que dicen "cita los artículos centrales del caso (máximo 4-6)" pero **no indican cuáles son**.

**El LLM no recibe orientación normativa específica.** Para un caso civil sobre cláusula penal (A005), el prompt dice "materia: civil" pero no dice "cita Código Civil arts. 1535, 1542, 1544, 1556". El LLM cita normas al azar y todas son incorrectas.

**Archivo:** `server.ts`, líneas 353-593

### 3.2. `subsumpcion.ts` solo tiene reglas para LABORAL

`aplicarSubsuncion()` (línea 65 de `src/server/subsumpcion.ts`) solo genera hipótesis para:
- Despido con cotizaciones moras (laboral)
- Feriado/HE (laboral)
- Tutela laboral
- Arrendamiento (Ley 18.101)
- Alimentos (Ley 14.908)

Para casos **civil** y **transito**, devuelve `[]` (vacío). No hay bloque de subsunción determinista inyectado al prompt para esas áreas.

**Archivo:** `src/server/subsumpcion.ts`, líneas 65-124

### 3.3. `materias.ts` define `normasSemilla` por área, pero `lineaMateriaPrompt()` no las inyecta

Cada materia en `MATERIAS` tiene un array `normasSemilla` (ej. civil: `["CC", "CPC", "L18101", ...]`), pero `lineaMateriaPrompt()` (línea 1170 de `materias.ts`) **no las incluye** en el prompt. Solo devuelve la materia, el origen, las señales crudas y las negaciones.

**Archivo:** `materias.ts`, líneas 986-1200 (especialmente `lineaMateriaPrompt`)

### 3.4. `validadorLegalHelp.ts` no tiene artículos clave para "transito"

`ARTICULOS_CLAVE_POR_AREA` (línea 35 de `validadorLegalHelp.ts`) tiene entradas para laboral, civil, familia, penal, administrativo, constitucional — **pero no para "transito"**. Los casos de tránsito no se validan contra artículos clave esperados.

**Archivo:** `validadorLegalHelp.ts`, líneas 35-42

### 3.5. El evaluador v2 extrae normas con regex del análisis generado

El script `eval-v2-runner.ts` (líneas 58-69) extrae normas del análisis con dos patrones regex:

```
/(código|ley|dfl)\s+(?:del\s+)?([a-zá-ú]+|...),\s*art\.?\s*(\d+)/gi
/art\.?\s*(\d+)\s*(?:del|de la|de)\s*(código|ley)\s+.../gi
```

Si el LLM no cita las normas esperadas en este formato, no se cuentan como correctas. Como el prompt no le indica qué normas citar, el LLM cita normas incorrectas o no cita nada verificable.

**Archivo:** `scripts/eval-v2-runner.ts`, líneas 58-69

---

## 4. HIPÓTESIS DESCARTADAS

| Hipótesis | Estado | Razón |
|-----------|--------|-------|
| El problema es Gemini (modelo) | ❌ Descartado | La materia se clasifica 16/16 correctamente. El modelo funciona para clasificación. |
| El problema es agotamiento de cuotas | ❌ Descartado | El análisis se genera (tiene longitud 4000-6000 chars). No hay errores de cuota en los resultados. |
| El problema son las regex de clasificación | ❌ Descartado | 16/16 materia correcta. Las regex funcionan. |
| El problema es el validador | ❌ Descartado | El validador solo verifica lo que el LLM ya generó. Si el LLM no cita las normas correctas, el validador no puede inventarlas. |
| El problema es BCN | ❌ Descartado | BCN verifica normas ya citadas. No es un motor de recuperación normativa. |

---

## 5. HIPÓTESIS CONFIRMADA (CAUSA RAÍZ)

**El pipeline clasifica la materia correctamente, pero no inyecta contexto normativo específico en el prompt para que el LLM cite las normas correctas.**

Flujo actual en `/api/analyze`:

```
usuario escribe relato
    ↓
clasificarMateria() → materia correcta (ej. "civil")
    ↓
líneaMateriaPrompt() → solo dice "MATERIA QUE GOBIERNA: Civil"
    ↓
verificarCitasBCN() → solo si el usuario ya citó normas en su relato
    ↓
SYSTEM_INSTRUCTION_ABOGADO → instrucciones genéricas, sin normas específicas
    ↓
LLM genera análisis → cita normas al azar → 0/16 correctas
```

Flujo requerido:

```
usuario escribe relato
    ↓
clasificarMateria() → materia correcta
    ↓
inyectar normas semilla del área en el prompt (ej. "Código Civil arts. 1535, 1542...")
    ↓
inyectar playbook procesal si aplica
    ↓
LLM genera análisis con normas correctas → normas correctas > 0
```

---

## 6. ARCHIVOS AUDITADOS (estado actual)

| Archivo | Estado | Hallazgo principal |
|---------|--------|-------------------|
| `server.ts` | ✅ Revisado | `/api/analyze` no inyecta normas específicas del área |
| `materias.ts` | ✅ Revisado | `normasSemilla` existen pero `lineaMateriaPrompt()` no las inyecta |
| `subsumpcion.ts` | ✅ Revisado | Solo tiene reglas para laboral (civil/transito devuelven []) |
| `bcnLeyChile.ts` | ✅ Revisado | Verificación, no recuperación normativa |
| `jurisprudenciaChile.ts` | ✅ Revisado | Recupera jurisprudencia por materia, pero no inyecta normas específicas |
| `plazosChile.ts` | ✅ Revisado | Motor determinista OK, pero no inyecta plazos en `/api/analyze` |
| `extractorChile.ts` | ✅ Revisado | Extrae normas mencionadas en el texto del usuario, no recupera normas faltantes |
| `validadorLegalHelp.ts` | ✅ Revisado | `ARTICULOS_CLAVE_POR_AREA` no tiene entrada para "transito" |
| `validadorInforme.ts` | ✅ Revisado | Validador post-salida, no afecta la generación |
| `llmEngine.ts` | ✅ Revisado | Motor de Gemini con fallback, funciona correctamente |
| `pipelineLegalHelp.ts` | ✅ Revisado | Solo usado en `/api/legalhelp/draft`, no en `/api/analyze` |
| `materiaDecision.ts` | ✅ Revisado | Clasificación determinista OK |
| `materiaCorpus.ts` | ✅ Revisado | BM25 para desempate, no para recuperación normativa |

---

## 7. RESULTADOS REPRODUCIBLES

Para reproducir el problema:

1. Ejecutar `scripts/eval-v2-runner.ts` contra `https://legalhelp.cl/api/analyze`
2. Observar que `normasCorrectas: 0` y `normasIncorrectas: 15`
3. Verificar que `areaCorrecta: 16/16`

El script requiere que el sitio esté desplegado y accesible. Usa `audience: "abogado"` en el request.

---

## 8. PLAN DE ACCIÓN INMEDIATO (FASE 1)

Basado en el MASTER PLAN, la FASE 1 es "Estabilización del motor LLM y cuotas". Pero dado que la causa raíz es la falta de inyección de normas específicas, la acción prioritaria es:

### FASE 1-A: Inyectar normas semilla en `/api/analyze`

Modificar `server.ts` para que, después de resolver la materia, se inyecten las `normasSemilla` del área en el prompt antes de llamar al LLM.

**Cambio en `server.ts` (aproximadamente después de la línea 451):**

```typescript
// Inyectar normas semilla del área detectada
const normasSemillaArea = resolucionMateria.slug
  ? MATERIAS[resolucionMateria.slug].normasSemilla
  : [];
if (normasSemillaArea.length) {
  promptContent += `\n\nNORMAS SEMELLA DEL ÁREA (citar las que apliquen al caso): ${normasSemillaArea.join(", ")}\n`;
}
```

### FASE 1-B: Agregar "transito" a `ARTICULOS_CLAVE_POR_AREA`

**Cambio en `validadorLegalHelp.ts` (línea 42):**

```typescript
transito: ["18290", "18287", "15231"],
```

### FASE 1-C: Extender `subsumpcion.ts` para civil y transito

Agregar reglas de subsunción para materias civiles y de tránsito, no solo laboral.

---

## 9. PRÓXIMOS PASOS (SEGÚN MASTER PLAN)

| Fase | Objetivo |
|------|----------|
| FASE 0 | ✅ Auditoría y reproducción de errores (este documento) |
| FASE 1 | Estabilización del motor LLM y cuotas + inyección de normas semilla |
| FASE 2 | Comparación con y sin regex semánticas |
| FASE 3 | Structured Outputs y Zod |
| FASE 4 | Recuperación normativa y validación de citas |
| FASE 5 | Jurisprudencia y manuales procesales |
| FASE 6 | Caché y optimización de costos |
| FASE 7 | Nueva página principal y selección de perfil |
| FASE 8 | LegalHelp Personas |
| FASE 9 | LegalHelp Pro |
| FASE 10 | Seguridad, evaluaciones y preparación de despliegue |

---

## 10. PROCEDIMIENTO DE ROLLBACK

- No se ha modificado la rama `main`. Todos los cambios se harán en `feature/legalhelp-v2`.
- Si algún cambio degrada la calidad, se puede hacer `git checkout main` y `git branch -D feature/legalhelp-v2`.
- Los scripts de evaluación v2 permiten medir antes y después de cada cambio.

---

## 11. ARCHIVOS CREADOS EN ESTA AUDITORÍA

- `docs/AUDITORIA_INICIAL.md` (este documento)

---

**Siguiente paso:** Proceder a FASE 1 con la inyección de normas semilla en `/api/analyze`.