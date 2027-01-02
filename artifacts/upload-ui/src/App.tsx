import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import PirepReview from "@/pages/pirep-review";
import PublicHome from "@/pages/public-home";
import { useEffect, useState } from "react";
import { clearAdminToken, getAdminToken, setAdminToken } from "@/lib/admin-auth";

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
      <Route path="/" component={PublicHome} />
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
