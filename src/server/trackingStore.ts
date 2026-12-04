import { Pool } from "pg";
import { dbUrl } from "../lib/orderStore.js";

let pool: Pool | undefined;
let schema: Promise<unknown> | undefined;

// Private schema: not exposed through Supabase public REST API.
// Every user-facing query must bind owner_id from a verified identity.
export async function trackingDb(): Promise<Pool> {
  const connectionString = dbUrl();
  if (!connectionString) throw new Error("TRACKING_DB_NOT_CONFIGURED");
  pool ??= new Pool({ connectionString, max: 2, connectionTimeoutMillis: 5000, idleTimeoutMillis: 10000 });
  schema ??= pool.query(`
    CREATE SCHEMA IF NOT EXISTS legal_tracking;
    REVOKE ALL ON SCHEMA legal_tracking FROM PUBLIC;
    CREATE TABLE IF NOT EXISTS legal_tracking.cases (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, rol text NOT NULL,
      tribunal text NOT NULL, provider_case_id text, created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(owner_id, provider_case_id), UNIQUE(owner_id, id)
    );
    CREATE TABLE IF NOT EXISTS legal_tracking.deadlines (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, case_id uuid NOT NULL,
      label text NOT NULL, due_on date NOT NULL, completed boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      FOREIGN KEY(owner_id,case_id) REFERENCES legal_tracking.cases(owner_id,id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS legal_tracking.alerts (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, case_id uuid NOT NULL,
      dedupe_key text NOT NULL, kind text NOT NULL, message text NOT NULL,
      event_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz,
      UNIQUE(owner_id,dedupe_key),
      FOREIGN KEY(owner_id,case_id) REFERENCES legal_tracking.cases(owner_id,id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS tracking_alerts_owner_idx ON legal_tracking.alerts(owner_id,event_at DESC);
    CREATE INDEX IF NOT EXISTS tracking_deadlines_due_idx ON legal_tracking.deadlines(due_on) WHERE NOT completed;
    REVOKE ALL ON ALL TABLES IN SCHEMA legal_tracking FROM PUBLIC;
  `).catch(err => { schema = undefined; throw err; });
  await schema;
  return pool;
}
