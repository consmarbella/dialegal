import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { importAuthorizedCase } from '../src/server/pjud/readOnlyWorker.js';

const HOST = '127.0.0.1';
const PORT = 47321;
const ORIGIN = 'https://legalhelp.cl';
const pairing = randomBytes(32).toString('hex');
const competencies = new Set(['Familia','Civil','Laboral','Cobranza','Penal','Corte Suprema','Corte Apelaciones']);
const MAX_TOTAL = 2_200_000;
type Job = { id: string; status: 'running'|'ready'|'error'; message: string; createdAt: number; result?: unknown; };
let current: Job | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;

function answer(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(data));
}
function authenticated(req: IncomingMessage) {
  const value = req.headers.authorization;
  if (typeof value !== 'string' || !/^Bearer [a-f0-9]{64}$/.test(value)) return false;
  return timingSafeEqual(Buffer.from(value.slice(7)), Buffer.from(pairing));
}
async function readBody(req: IncomingMessage) {
  if (!/^application\/json(?:;|$)/i.test(String(req.headers['content-type'] || ''))) throw new Error('Content-Type inválido');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const b = Buffer.from(chunk);
    size += b.length;
    if (size > 8192) throw new Error('Solicitud demasiado grande');
    chunks.push(b);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function validate(input: any) {
  const rit = String(input?.rit || '').trim().toUpperCase();
  const tribunal = String(input?.tribunal || '').trim();
  const competencia = String(input?.competencia || '');
  if (!/^[A-Z]{1,3}-\d{1,9}-\d{4}$/.test(rit) || !tribunal || tribunal.length > 160 || !competencies.has(competencia)) throw new Error('Verifica RIT, tribunal y competencia.');
  return { rit, tribunal, competencia };
}
async function run(job: Job, input: ReturnType<typeof validate>) {
  let dir: string | undefined;
  try {
    dir = await mkdtemp(join(tmpdir(), 'legalhelp-pjud-'));
    const manifest = await importAuthorizedCase({ ...input, outputDirectory: dir });
    const files: { name: string; mimeType: string; data: string }[] = [];
    let total = 0;
    const omitted: string[] = [];
    for (const doc of manifest.documents) {
      if (doc.status !== 'downloaded' || !doc.filename) continue;
      if (!/^folio-[a-zA-Z0-9_-]+-\d+\.pdf$/.test(doc.filename)) throw new Error('Nombre de archivo inesperado.');
      const path = join(dir, doc.filename);
      const size = (await stat(path)).size;
      if (total + size > MAX_TOTAL || files.length >= 6) { omitted.push(doc.folio); continue; }
      const data = await readFile(path);
      if (data.subarray(0,5).toString() !== '%PDF-') { omitted.push(doc.folio); continue; }
      total += data.length;
      files.push({name:doc.filename,mimeType:'application/pdf',data:data.toString('base64')});
    }
    job.status = 'ready';
    job.message = 'Consulta terminada. Revisa el alcance y los documentos recuperados.';
    job.result = { manifest, files, omitted };
  } catch {
    job.status = 'error';
    job.message = 'No se pudo completar la consulta. La sesión expiró o la interfaz del PJUD no coincidió con los selectores del prototipo. No se realizó ninguna presentación.';
  } finally {
    if (dir) await rm(dir,{recursive:true,force:true}).catch(()=>{});
    if (current === job) {
      timeout = setTimeout(()=>{if(current === job) current = undefined;}, 10 * 60_000);
      timeout.unref();
    }
  }
}
const server = createServer(async (req,res)=>{
  // Strict loopback binding and exact trusted website origin. No cookies,
  // credentials from PJUD, cloud storage, or unauthenticated jobs.
  if (req.headers.host !== HOST + ':' + PORT || req.headers.origin !== ORIGIN) {
    answer(res,403,{error:'Origen no autorizado'}); return;
  }
  res.setHeader('Access-Control-Allow-Origin',ORIGIN);
  res.setHeader('Vary','Origin');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods','GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network','true');
    res.writeHead(204);res.end();return;
  }
  if (!authenticated(req)) { answer(res,401,{error:'Código de conexión inválido'});return; }
  try {
    const path = new URL(req.url || '/', 'http://' + HOST).pathname;
    if (path === '/v1/health' && req.method === 'GET') { answer(res,200,{version:1,ready:true}); return; }
    if (path === '/v1/jobs' && req.method === 'POST') {
      if (current) { answer(res,409,{error:'Ya hay una consulta. Finaliza o limpia la consulta anterior.'}); return; }
      const input = validate(await readBody(req));
      const job: Job = {id:randomUUID(),status:'running',message:'Autentícate en el navegador oficial que se abre. El agente continuará automáticamente.',createdAt:Date.now()};
      current=job;
      void run(job,input);
      answer(res,202,{id:job.id,status:job.status,message:job.message});return;
    }
    if (path.startsWith('/v1/jobs/') && current?.id === path.slice('/v1/jobs/'.length)) {
      if (req.method === 'GET') { answer(res,200,current);return; }
      if (req.method === 'DELETE') {
        if(current.status==='running'){answer(res,409,{error:'La consulta sigue en ejecución. Cierra el navegador oficial para interrumpirla.'});return;}
        clearTimeout(timeout);current=undefined;answer(res,200,{ok:true});return;
      }
    }
    answer(res,404,{error:'Consulta no encontrada'});
  } catch { answer(res,400,{error:'Solicitud inválida'}); }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(PORT,HOST,()=>{
  console.log('Agente judicial LegalHelp listo en http://' + HOST + ':' + PORT);
  console.log('Código de conexión temporal (no es tu ClaveÚnica): ' + pairing);
  console.log('Introduce este código exclusivamente en https://legalhelp.cl/monitor-judicial.');
  console.log('Mantén abierta esta ventana durante la consulta.');
});
