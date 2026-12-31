import { useState } from "react";

type Report = Record<string, any>;

export default function PirepReview() {
  const [password, setPassword] = useState("");
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ifReady, setIfReady] = useState(false);
  const [userIds, setUserIds] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Record<string, string>>({});

  async function load() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/pirep-review", { headers: { Authorization: `Bearer ${password}` }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load reports.");
      setReports(data.reports); setIfReady(data.infiniteFlightConfigured);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load reports."); }
    finally { setBusy(false); }
  }

  async function check(report: Report) {
    const key = String(report.id);
    setChecks(v => ({ ...v, [key]: "Checking…" }));
    try {
      const response = await fetch("/api/pirep-review/check", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${password}` }, body: JSON.stringify({ reportId: report.id, userId: userIds[key] }) });
      const data = await response.json();
      setChecks(v => ({ ...v, [key]: data.message || data.error || "Cross-check unavailable." }));
    } catch { setChecks(v => ({ ...v, [key]: "Cross-check unavailable. Try again later." })); }
  }

  const field = (r: Report, ...keys: string[]) => keys.map(k => r[k]).find(v => typeof v === "string" || typeof v === "number") || "—";
  return <main className="min-h-screen bg-slate-50 p-5 text-slate-900 sm:p-10"><div className="mx-auto max-w-5xl space-y-6">
    <a href="/" className="text-sm font-semibold text-teal-700">← Back to route dashboard</a>
    <header><p className="text-xs font-bold uppercase tracking-widest text-teal-700">EgyptAir Virtual · Staff</p><h1 className="mt-2 text-3xl font-bold">PIREP review</h1><p className="mt-2 text-slate-600">Review the latest Atlas reports and check a pilot’s online flight history.</p></header>
    {!reports && <section className="rounded-xl border bg-white p-6 shadow-sm"><label htmlFor="review-password" className="block font-semibold">Staff review password</label><p className="mt-1 text-sm text-slate-500">Enter the password configured by your administrator.</p><form onSubmit={e => { e.preventDefault(); void load(); }} className="mt-4 flex flex-wrap gap-3"><input id="review-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="min-w-64 rounded-md border px-3 py-2" /><button disabled={busy || !password} className="rounded-md bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy ? "Loading…" : "Open reports"}</button></form>{error && <p role="alert" className="mt-3 text-red-700">{error}</p>}</section>}
    {reports && <><section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">A matching flight is a lead for staff review, not proof or automatic approval. Confirm the pilot’s ID and flight details in Atlas and Infinite Flight. {!ifReady && "Infinite Flight access has not been configured yet."}</section><div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Latest reports ({reports.length})</h2><button onClick={() => void load()} className="text-sm font-semibold text-teal-700">Refresh</button></div>{error && <p role="alert" className="text-red-700">{error}</p>}{reports.length === 0 && <p>No reports returned by Atlas.</p>}{reports.map((r, index) => { const id = String(r.id ?? index); const member = r.membership || r.Membership || r.member || {}; const pilot = member.callsign || member.name || member.username || r.pilotName || r.callsign || `Member ${r.membershipID ?? "unknown"}`; return <article key={id} className="rounded-xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-lg font-bold">{String(field(r, "flightNum", "flightNumber", "flight_number"))} <span className="text-sm font-normal text-slate-500">· PIREP #{id}</span></h3><p className="mt-1 text-slate-700">{String(pilot)} · {String(field(r, "date", "flightDate", "createdAt")).slice(0, 10)}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-sm">{String(field(r, "status", "pirepStatus"))}</span></div><p className="mt-4 font-medium">{String(field(r, "depICAO", "departureICAO", "origin"))} → {String(field(r, "arrICAO", "arrivalICAO", "destination"))}</p><p className="mt-1 text-sm text-slate-600">Aircraft: {String(r.Aircraft?.name || r.aircraft?.name || (typeof r.aircraft === "string" ? r.aircraft : "See Atlas"))} · Duration: {String(r.estFThrs ?? "?")}h {String(r.estFTmins ?? "?")}m</p><div className="mt-4 flex flex-wrap items-end gap-2"><label className="text-sm">Pilot’s Infinite Flight user ID<input value={userIds[id] || ""} onChange={e => setUserIds(v => ({ ...v, [id]: e.target.value }))} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" className="mt-1 block w-80 max-w-full rounded-md border px-3 py-2" /></label><button disabled={!ifReady || !userIds[id]} onClick={() => void check(r)} className="rounded-md border border-teal-700 px-4 py-2 font-semibold text-teal-700 disabled:opacity-40">Check flight</button></div>{checks[id] && <p role="status" className="mt-3 text-sm text-slate-700">{checks[id]}</p>}</article>})}</>}
  </div></main>;
}
