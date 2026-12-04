import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyNexulex, fechaValida, safeEqual, AVISOS_PLAZO } from "../src/server/trackingPolicy.js";
const secret = "fictional-test-secret-123456789";
const ts = "1796396400", now = Number(ts) * 1000;
const body = Buffer.from(JSON.stringify({id:"evt-demo",type:"causa.movement.created",orgId:"org-demo",data:{causa:{id:"C-123"}}}));
const sig = "v1=" + createHmac("sha256",secret).update(ts+".").update(body).digest("hex");
const checks: [string, () => void][] = [
  ["valid signature", () => assert.equal(verifyNexulex(body,ts,sig,secret,now),true)],
  ["changed payload", () => assert.equal(verifyNexulex(Buffer.concat([body,Buffer.from(" ")]),ts,sig,secret,now),false)],
  ["wrong secret", () => assert.equal(verifyNexulex(body,ts,sig,secret+"x",now),false)],
  ["expired timestamp", () => assert.equal(verifyNexulex(body,ts,sig,secret,now+301000),false)],
  ["malformed signature", () => assert.equal(verifyNexulex(body,ts,"v1=abc",secret,now),false)],
  ["leap day", () => assert.equal(fechaValida("2028-02-29"),true)],
  ["invalid date", () => assert.equal(fechaValida("2026-02-30"),false)],
  ["invalid token comparison", () => assert.equal(safeEqual("a","ab"),false)],
  ["reminder thresholds", () => assert.deepEqual([...AVISOS_PLAZO],[7,3,1,0])],
];
for (const [name, run] of checks) { run(); console.log("PASS "+name); }
console.log(checks.length+"/"+checks.length+" tracking policy checks");
