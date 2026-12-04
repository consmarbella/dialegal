import express, { type Request, type Response, type NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { trackingDb } from "./trackingStore.js";
import { AVISOS_PLAZO, fechaValida, safeEqual, verifyNexulex } from "./trackingPolicy.js";

const id = z.string().uuid();
const short = z.string().trim().min(1).max(200);
const providerId = z.union([z.string().trim().min(1).max(150), z.number().int().nonnegative()]).transform(String);
const fecha = z.string().refine(fechaValida);
const caseInput = z.object({ rol: short, tribunal: short, providerCaseId: providerId.optional(), authorized: z.literal(true) });
const deadlineInput = z.object({ caseId: id, label: short, dueOn: fecha, confirmed: z.literal(true) });
const eventInput = z.object({
  id: providerId, orgId: providerId, type: z.string().max(100),
  createdAt: z.string().datetime({ offset: true }),
  data: z.object({ causa: z.object({ id: providerId }) }).optional(),
});

const enabled = () => process.env.LEGAL_TRACKING_ENABLED === "true";
const pilotOwner = () => process.env.LEGAL_TRACKING_OWNER_ID || "";
const pilotOrg = () => process.env.NEXULEX_ORG_ID || "";

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
function wrap(fn: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, _next: NextFunction) => {
    res.setHeader("Cache-Control", "no-store");
    if (!enabled()) { res.status(503).json({ error: "Seguimiento no habilitado." }); return; }
    void fn(req, res).catch((err: unknown) => {
      if (err instanceof HttpError) { res.status(err.status).json({ error: err.message }); return; }
      // Never log legal data, raw webhooks, tokens or database connection details.
      console.error("[tracking] operation failed");
      res.status(503).json({ error: "Seguimiento temporalmente no disponible." });
    });
  };
}

// Supabase validates the token with its Auth service. Never trust a caller-supplied user ID.
async function owner(req: Request): Promise<string> {
  const token = req.get("authorization") || "";
  if (!/^Bearer [^\s]+$/.test(token) || token.length > 8192) throw new HttpError(401, "Inicia sesión.");
  const { url: base, key } = publicSupabaseConfig();
  const response = await fetch(base + "/auth/v1/user", {
    headers: { apikey: key, Authorization: token }, redirect: "error", signal: AbortSignal.timeout(5000),
  });
  if (response.status === 401 || response.status === 403) throw new HttpError(401, "Sesión inválida.");
  if (!response.ok) throw new HttpError(503, "No se pudo verificar la sesión.");
  const user = z.object({ id }).safeParse(await response.json());
  if (!user.success) throw new HttpError(401, "Sesión inválida.");
  return user.data.id;
}
function parsed<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new HttpError(400, "Datos inválidos o confirmación pendiente.");
  return result.data;
}

// Mount BEFORE any JSON parser: signature covers the exact bytes received.
export const trackingWebhook = express.Router();
trackingWebhook.post("/nexulex", express.raw({ type: "application/json", limit: "128kb" }), wrap(async (req, res) => {
  const secret = process.env.NEXULEX_WEBHOOK_SECRET || "";
  if (!secret || !pilotOrg() || !id.safeParse(pilotOwner()).success) throw new HttpError(503, "Proveedor no configurado.");
  if (!Buffer.isBuffer(req.body) || !verifyNexulex(req.body, req.get("nexulex-webhook-timestamp") || "", req.get("nexulex-webhook-signature") || "", secret)) {
    throw new HttpError(401, "Firma inválida.");
  }
  let data: unknown;
  try { data = JSON.parse(req.body.toString("utf8")); } catch { throw new HttpError(400, "JSON inválido."); }
  const event = parsed(eventInput, data);
  if (event.orgId !== pilotOrg()) throw new HttpError(403, "Organización no autorizada.");
  if (event.id !== req.get("nexulex-webhook-id") || event.type !== req.get("nexulex-webhook-event")) throw new HttpError(400, "Evento inconsistente.");
  if (event.type === "webhook.test") { res.json({ ok: true, test: true }); return; }
  if (event.type !== "causa.movement.created" && event.type !== "causa.stage_changed") { res.json({ ok: true, ignored: true }); return; }
  if (!event.data) throw new HttpError(400, "Falta causa.");
  const db = await trackingDb();
  const result = await db.query(`
    INSERT INTO legal_tracking.alerts(id,owner_id,case_id,dedupe_key,kind,message,event_at)
    SELECT $1,c.owner_id,c.id,$2,'movement',$3,$4::timestamptz
    FROM legal_tracking.cases c WHERE c.owner_id=$5::uuid AND c.provider_case_id=$6
    ON CONFLICT(owner_id,dedupe_key) DO NOTHING
  `, [randomUUID(), "nexulex:" + event.id,
    "Novedad informada por el proveedor. Revisar la resolución original y confirmar forma y fecha de notificación.",
    event.createdAt, pilotOwner(), event.data.causa.id]);
  res.json({ ok: true, inserted: result.rowCount === 1 });
}));

export const trackingRouter = express.Router();

// Only a publishable/anon key may be exposed to the browser. Reject service-role keys.
function publicSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key || !url.startsWith("https://")) throw new HttpError(503, "Autenticación no configurada.");
  let publicKey = key.startsWith("sb_publishable_");
  if (!publicKey) {
    try { publicKey = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8")).role === "anon"; }
    catch { publicKey = false; }
  }
  if (!publicKey) throw new HttpError(503, "Falta una llave pública de autenticación.");
  return { url, key };
}
trackingRouter.get("/auth-config", wrap(async (_req, res) => {
  res.json(publicSupabaseConfig());
}));

trackingRouter.get("/dashboard", wrap(async (req, res) => {
  const user = await owner(req), db = await trackingDb();
  const [cases, deadlines, alerts] = await Promise.all([
    db.query("SELECT id,rol,tribunal,provider_case_id,created_at FROM legal_tracking.cases WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 500", [user]),
    db.query("SELECT id,case_id,label,due_on::text,completed FROM legal_tracking.deadlines WHERE owner_id=$1 AND NOT completed ORDER BY due_on LIMIT 500", [user]),
    db.query("SELECT id,case_id,kind,message,event_at,read_at FROM legal_tracking.alerts WHERE owner_id=$1 ORDER BY event_at DESC LIMIT 500", [user]),
  ]);
  res.json({ cases: cases.rows, deadlines: deadlines.rows, alerts: alerts.rows, limited: true });
}));
trackingRouter.post("/causas", wrap(async (req, res) => {
  const user = await owner(req), input = parsed(caseInput, req.body), db = await trackingDb();
  if (input.providerCaseId && (user !== pilotOwner() || !pilotOrg())) throw new HttpError(403, "Integración externa no habilitada para esta cuenta.");
  const result = await db.query(`INSERT INTO legal_tracking.cases(id,owner_id,rol,tribunal,provider_case_id)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT(owner_id,provider_case_id) DO NOTHING RETURNING id`,
    [randomUUID(), user, input.rol, input.tribunal, input.providerCaseId || null]);
  if (!result.rowCount) throw new HttpError(409, "Causa ya vinculada.");
  res.status(201).json({ id: result.rows[0].id });
}));
trackingRouter.post("/plazos", wrap(async (req, res) => {
  const user = await owner(req), input = parsed(deadlineInput, req.body), db = await trackingDb();
  const result = await db.query(`INSERT INTO legal_tracking.deadlines(id,owner_id,case_id,label,due_on)
    SELECT $1,owner_id,id,$2,$3::date FROM legal_tracking.cases WHERE owner_id=$4 AND id=$5 RETURNING id`,
    [randomUUID(), input.label, input.dueOn, user, input.caseId]);
  if (!result.rowCount) throw new HttpError(404, "Causa no encontrada.");
  res.status(201).json({ id: result.rows[0].id, note: "Fecha confirmada por el usuario; no es cálculo legal automático." });
}));
trackingRouter.post("/plazos/:id/completar", wrap(async (req, res) => {
  const user = await owner(req), deadline = parsed(id, req.params.id), db = await trackingDb();
  const result = await db.query("UPDATE legal_tracking.deadlines SET completed=true WHERE owner_id=$1 AND id=$2", [user, deadline]);
  if (!result.rowCount) throw new HttpError(404, "Plazo no encontrado.");
  res.json({ ok: true });
}));
trackingRouter.post("/alertas/:id/leer", wrap(async (req, res) => {
  const user = await owner(req), alert = parsed(id, req.params.id), db = await trackingDb();
  const result = await db.query("UPDATE legal_tracking.alerts SET read_at=COALESCE(read_at,now()) WHERE owner_id=$1 AND id=$2", [user, alert]);
  if (!result.rowCount) throw new HttpError(404, "Alerta no encontrada.");
  res.json({ ok: true });
}));

// A daily run is idempotent; dates are interpreted in Chile, not UTC.
// Reminders use only dates explicitly entered and confirmed by the user.
trackingRouter.get("/cron", (_req, res, next) => {
  if (!enabled()) { res.json({ ok: true, skipped: true }); return; }
  next();
}, wrap(async (req, res) => {
  const secret = process.env.CRON_SECRET || "";
  if (secret.length < 24 || !safeEqual(req.get("authorization") || "", "Bearer " + secret)) throw new HttpError(401, "No autorizado.");
  const db = await trackingDb();
  const result = await db.query(`
    WITH candidates AS (
      SELECT d.*, ((d.due_on - (now() AT TIME ZONE 'America/Santiago')::date)) AS days
      FROM legal_tracking.deadlines d WHERE NOT completed
    )
    INSERT INTO legal_tracking.alerts(id,owner_id,case_id,dedupe_key,kind,message)
    SELECT gen_random_uuid(),owner_id,case_id,'deadline:'||id::text||':'||days::text,
      'deadline','Recordatorio de fecha confirmada: '||label||' ('||due_on::text||'). Verificar vigencia con el expediente.'
    FROM candidates WHERE days=ANY($1::int[])
    ON CONFLICT(owner_id,dedupe_key) DO NOTHING
  `, [[...AVISOS_PLAZO]]);
  res.json({ ok: true, inserted: result.rowCount });
}));
