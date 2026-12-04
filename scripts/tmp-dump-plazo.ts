// tmp-dump-plazo.ts — inspección honesta: ¿qué dice el premium del pagaré sobre el plazo?
import "dotenv/config";
const BASE = "http://localhost:3000";
const ADMIN_CODE = process.env.ADMIN_UNLOCK_CODE || "4321";
const DEMANDA = `Demanda Ejecutiva de Cobro de Pagaré. Con fecha 15 de mayo de 2025, el demandado suscribió un pagaré a la orden por $15.500.000, en 12 cuotas mensuales de $1.291.666. La falta de pago de la cuota N° 4 del 15 de septiembre de 2025 activó la cláusula de aceleración, exigiendo el saldo de $11.625.000 más intereses del 1,8% mensual. Artículos 1437, 1545 y 1551 del Código Civil; artículos 434 N° 4, 437, 438 y 443 del CPC; Ley 18.092 artículos 102 a 107. POR TANTO: despachar mandamiento de ejecución y embargo por $11.625.000, requiriendo de pago y embargando bienes. Me notificaron esta demanda a mí (soy el demandado). ¿Cómo me defiendo?`;

const unlockRes = await fetch(`${BASE}/api/payment/admin-unlock`, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: ADMIN_CODE }),
});
const unlockData = await unlockRes.json();
const r = await fetch(`${BASE}/api/premium-report`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ orderId: unlockData.orderId, userStory: DEMANDA, documentText: "", notificationDate: "", area: null }),
});
const d = await r.json();
const rep: string = d.report || "";
const lineas = rep.split(/\n+/).filter((l) => /d[ií]as|plazo|459|462|oposici/i.test(l));
console.log("=== LÍNEAS CON PLAZO/DÍAS ===");
for (const l of lineas.slice(0, 14)) console.log("•", l.trim().slice(0, 190));
console.log("\ncuenta '8 días':", /(8|ocho)\s*d[ií]as/i.test(rep), "| '4 a 8':", /4\s+a\s+8/i.test(rep), "| '18 días':", /18\s*d[ií]as/i.test(rep));
