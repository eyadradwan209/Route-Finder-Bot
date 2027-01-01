import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import PirepReview from "@/pages/pirep-review";
import { useEffect, useState } from "react";
import { clearAdminToken, getAdminToken, setAdminToken } from "@/lib/admin-auth";

function PublicPage() {
  return <main className="min-h-screen bg-slate-950 text-slate-100"><div className="mx-auto max-w-4xl px-6 py-20"><p className="text-sm font-bold uppercase tracking-widest text-cyan-300">EgyptAir Virtual Group</p><h1 className="mt-5 text-4xl font-bold sm:text-5xl">Our operations dashboard</h1><p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">A staff tool for managing virtual airline routes, featured airports, Discord route posts and pilot flight reports. It brings together our Atlas crew center and, when approved, Infinite Flight flight information.</p><section className="mt-12 grid gap-5 sm:grid-cols-2"><div className="rounded-xl border border-slate-700 p-6"><h2 className="font-semibold text-white">Route planning</h2><p className="mt-2 text-slate-300">Staff can schedule featured airports and prepare daily routes for our virtual pilots.</p></div><div className="rounded-xl border border-slate-700 p-6"><h2 className="font-semibold text-white">Flight reports</h2><p className="mt-2 text-slate-300">Staff can review Atlas PIREPs and compare reported flights with Infinite Flight online flight history when the connection is available.</p></div></section><div className="mt-10"><a href="/admin" className="inline-block rounded-lg bg-cyan-400 px-5 py-3 font-bold text-slate-950">Staff sign in</a></div><p className="mt-10 text-sm text-slate-400">For Infinite Flight simulation and virtual airline activities only.</p></div></main>;
}

function StaffArea({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  async function verify(value: string) {
    const response = await fetch("/api/admin-session", { headers: { Authorization: `Bearer ${value}` }, cache: "no-store" });
    return response.ok;
  }
  useEffect(() => { const existing = getAdminToken(); if (!existing) { setReady(true); return; } verify(existing).then(ok => { if (!ok) clearAdminToken(); setSignedIn(ok); }).catch(() => { clearAdminToken(); }).finally(() => setReady(true)); }, []);
  async function login(event: React.FormEvent) { event.preventDefault(); setError(""); try { if (!(await verify(token))) throw new Error("Sign-in failed. Check your staff access key."); setAdminToken(token); setToken(""); setSignedIn(true); } catch (e) { setError(e instanceof Error ? e.message : "Could not sign in."); } }
  if (!ready) return <main className="p-8">Checking staff access…</main>;
  if (!signedIn) return <main className="min-h-screen bg-slate-50 p-6"><div className="mx-auto mt-20 max-w-md rounded-xl border bg-white p-7 shadow-sm"><a href="/" className="text-sm text-teal-700">← About the dashboard</a><h1 className="mt-5 text-2xl font-bold">Staff sign in</h1><p className="mt-2 text-sm text-slate-600">Enter the staff access key configured by your administrator.</p><form onSubmit={login} className="mt-5 space-y-4"><label className="block text-sm font-medium" htmlFor="staff-key">Staff access key</label><input id="staff-key" type="password" autoComplete="current-password" value={token} onChange={e => setToken(e.target.value)} className="w-full rounded-md border px-3 py-2" required /><button className="w-full rounded-md bg-teal-700 px-4 py-2 font-semibold text-white">Sign in</button></form>{error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}</div></main>;
  return <><div className="mx-auto flex max-w-7xl justify-end px-6 pt-4"><button className="text-sm font-medium text-teal-700" onClick={() => { clearAdminToken(); setSignedIn(false); }}>Sign out</button></div>{children}</>;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={PublicPage} />
      <Route path="/admin"> <StaffArea><Home /></StaffArea> </Route>
      <Route path="/pireps"> <StaffArea><PirepReview /></StaffArea> </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
