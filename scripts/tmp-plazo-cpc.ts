// tmp-plazo-cpc.ts — leer Arts. 459-462 CPC del XML oficial BCN para zanjar
// el plazo REAL de oposición en juicio ejecutivo chileno.
import "dotenv/config";
const { verificarCitasBCN } = await import("../bcnLeyChile.js");
const v = await verificarCitasBCN(["Código de Procedimiento Civil arts. 459, 460, 461 y 462"]);
for (const a of v.verificados) {
  console.log(`\n=== ${a.nombreNorma}, Art. ${a.articulo} ===\n${a.texto}`);
}
