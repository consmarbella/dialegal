import React, { useEffect, useState } from "react";

type Config = { url: string; key: string };
type Dashboard = {
  cases: { id: string; rol: string; tribunal: string; provider_case_id?: string }[];
  deadlines: { id: string; case_id: string; label: string; due_on: string }[];
  alerts: { id: string; case_id: string; kind: string; message: string; event_at: string; read_at?: string }[];
};

export function TrackingPanel() {
  const [config, setConfig] = useState<Config | null>(null);
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<Dashboard | null>(null);
  const [rol, setRol] = useState("");
  const [tribunal, setTribunal] = useState("");
  const [providerCaseId, setProviderCaseId] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [caseId, setCaseId] = useState("");
  const [label, setLabel] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/seguimiento/auth-config", { cache: "no-store" })
      .then(async r => { if (!r.ok) throw Error("El seguimiento todavía no está habilitado."); return r.json(); })
      .then(c => { if (live) setConfig(c); })
      .catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, []);

  async function request(path: string, body?: unknown, session = token) {
    const r = await fetch("/api/seguimiento/" + path, {
      method: body === undefined ? "GET" : "POST", cache: "no-store",
      headers: { Authorization: "Bearer " + session, "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const value = await r.json();
    if (!r.ok) {
      if (r.status === 401) { setToken(""); setData(null); }
      throw Error(value.error || "No se pudo completar la operación.");
    }
    return value;
  }
  async function refresh(session = token) { setData(await request("dashboard", undefined, session)); }
  async function act(fn: () => Promise<void>) {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Error de operación."); }
    finally { setBusy(false); }
  }
  async function auth(path: string, body: object) {
    if (!config) throw Error("Autenticación no configurada.");
    const r = await fetch(config.url + "/auth/v1/" + path, {
      method: "POST", headers: { apikey: config.key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await r.json();
    if (!r.ok) throw Error("No se pudo completar la autenticación. Verifica tu correo o código.");
    return result;
  }
  const field = "w-full rounded-lg border border-slate-300 p-2";
  const btn = "rounded-lg bg-blue-700 px-4 py-2 font-medium text-white disabled:opacity-50";
  const caseName = (cid: string) => data?.cases.find(c => c.id === cid)?.rol || "Causa";

  return <section className="space-y-5">
    <div>
      <h2 className="text-2xl font-bold">Seguimiento de causas</h2>
      <p className="text-sm text-slate-600">Panel piloto. Los avisos no sustituyen la notificación judicial ni acreditan un plazo procesal.</p>
    </div>
    {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {!token ? <form className="space-y-3" onSubmit={e => {
      e.preventDefault();
      void act(async () => {
        if (!sent) { await auth("otp", { email, create_user: false }); setSent(true); }
        else {
          const r = await auth("verify", { email, token: otp, type: "email" });
          if (typeof r.access_token !== "string") throw Error("Sesión no disponible.");
          await refresh(r.access_token); setToken(r.access_token); setOtp("");
        }
      });
    }}>
      <p className="text-sm">Acceso para cuentas piloto autorizadas. Introduce el código enviado a tu correo.</p>
      <label className="block text-sm">Correo<input className={field} type="email" required value={email} onChange={e => { setEmail(e.target.value); setSent(false); }} /></label>
      {sent && <label className="block text-sm">Código<input className={field} autoComplete="one-time-code" required value={otp} onChange={e => setOtp(e.target.value)} /></label>}
      <button className={btn} disabled={busy || !config}>{sent ? "Ingresar" : "Enviar código"}</button>
    </form> : <>
      <div className="flex flex-wrap gap-2">
        <button className={btn} disabled={busy} onClick={() => void act(() => refresh())}>Actualizar panel</button>
        <button className="rounded-lg border p-2" onClick={() => { setToken(""); setData(null); setOtp(""); setSent(false); }}>Cerrar acceso local</button>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-slate-100 p-3"><strong>{data?.cases.length || 0}</strong><p className="text-xs">Causas</p></div>
        <div className="rounded-lg bg-slate-100 p-3"><strong>{data?.deadlines.length || 0}</strong><p className="text-xs">Fechas pendientes</p></div>
        <div className="rounded-lg bg-blue-50 p-3"><strong>{data?.alerts.filter(a => !a.read_at).length || 0}</strong><p className="text-xs">Nuevas alertas</p></div>
      </div>
      <form className="space-y-2 rounded-xl border p-4" onSubmit={e => {
        e.preventDefault(); void act(async () => {
          await request("causas", { rol, tribunal, providerCaseId: providerCaseId || undefined, authorized });
          setRol(""); setTribunal(""); setProviderCaseId(""); setAuthorized(false); await refresh();
        });
      }}>
        <h3 className="font-bold">Registrar causa</h3>
        <input className={field} placeholder="Rol o RIT" aria-label="Rol o RIT" required value={rol} onChange={e => setRol(e.target.value)} />
        <input className={field} placeholder="Tribunal" aria-label="Tribunal" required value={tribunal} onChange={e => setTribunal(e.target.value)} />
        <input className={field} placeholder="ID Nexulex (opcional, piloto)" aria-label="ID Nexulex" value={providerCaseId} onChange={e => setProviderCaseId(e.target.value)} />
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={authorized} onChange={e => setAuthorized(e.target.checked)} />Tengo autorización para gestionar esta causa.</label>
        <button className={btn} disabled={busy || !authorized}>Registrar</button>
      </form>
      <div className="rounded-xl border p-4">
        <h3 className="font-bold">Mis causas</h3>
        {data?.cases.map(c => <div key={c.id} className="border-b py-2 text-sm"><strong>{c.rol}</strong> · {c.tribunal}{c.provider_case_id && " · Vinculada"}</div>)}
        {!data?.cases.length && <p className="text-sm">Sin causas registradas.</p>}
      </div>
      <form className="space-y-2 rounded-xl border p-4" onSubmit={e => {
        e.preventDefault(); void act(async () => {
          await request("plazos", { caseId, label, dueOn, confirmed }); setLabel(""); setDueOn(""); setConfirmed(false); await refresh();
        });
      }}>
        <h3 className="font-bold">Agregar fecha confirmada</h3>
        <select className={field} required value={caseId} onChange={e => setCaseId(e.target.value)}><option value="">Seleccionar causa</option>{data?.cases.map(c => <option key={c.id} value={c.id}>{c.rol} · {c.tribunal}</option>)}</select>
        <input className={field} required aria-label="Actuación pendiente" placeholder="Actuación pendiente" value={label} onChange={e => setLabel(e.target.value)} />
        <input className={field} required aria-label="Fecha confirmada" type="date" value={dueOn} onChange={e => setDueOn(e.target.value)} />
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />He verificado la fecha en el expediente.</label>
        <button className={btn} disabled={busy || !confirmed || !caseId}>Guardar recordatorio</button>
      </form>
      <div className="rounded-xl border p-4 space-y-2">
        <h3 className="font-bold">Fechas pendientes</h3>
        {data?.deadlines.map(d => <div key={d.id} className="border-b py-2 text-sm">{d.due_on} · {caseName(d.case_id)} · {d.label} <button className="text-blue-700 underline" disabled={busy} onClick={() => void act(async () => { await request("plazos/"+d.id+"/completar", {}); await refresh(); })}>Completar</button></div>)}
        {!data?.deadlines.length && <p className="text-sm">Sin fechas pendientes.</p>}
      </div>
      <div className="rounded-xl border p-4 space-y-2">
        <h3 className="font-bold">Bandeja de alertas</h3>
        {data?.alerts.map(a => <div key={a.id} className="border-b py-2 text-sm"><strong>{caseName(a.case_id)}</strong> · {new Date(a.event_at).toLocaleString("es-CL")}<p>{a.message}</p>{!a.read_at && <button className="text-blue-700 underline" disabled={busy} onClick={() => void act(async () => { await request("alertas/"+a.id+"/leer", {}); await refresh(); })}>Marcar leída</button>}</div>)}
        {!data?.alerts.length && <p className="text-sm">Sin novedades recibidas. Esto no acredita que el tribunal no haya publicado actuaciones.</p>}
      </div>
      <p className="text-xs text-slate-500">Se muestran hasta 500 registros por categoría. La sesión se mantiene solo mientras esta vista esté abierta.</p>
    </>}
  </section>;
}
