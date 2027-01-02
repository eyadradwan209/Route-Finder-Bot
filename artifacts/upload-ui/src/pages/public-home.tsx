import { ArrowDown, ArrowRight, CalendarDays, ClipboardCheck, Globe2, LockKeyhole, Plane, Route } from "lucide-react";

const features = [
  { number: "01", icon: Route, title: "Routes & planning", text: "Build and manage our virtual route network, plan featured airports and prepare daily flights for pilots." },
  { number: "02", icon: CalendarDays, title: "Daily dispatch", text: "Share selected routes with our Discord community, with flight details and links to file a PIREP in Atlas." },
  { number: "03", icon: ClipboardCheck, title: "Flight reports", text: "Review Atlas pilot reports in one place. Infinite Flight flight-history checks are planned when access is configured." },
];

function FlightGraphic() {
  return <div aria-hidden="true" className="relative h-[300px] overflow-hidden rounded-[28px] border border-white/10 bg-[#0d243a] sm:h-[390px] lg:h-[470px]">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_50%,rgba(37,148,166,0.20),transparent_65%)]" />
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 460" fill="none" preserveAspectRatio="xMidYMid slice">
      <g stroke="#6fb0ba" strokeOpacity=".12"><ellipse cx="300" cy="230" rx="230" ry="190"/><ellipse cx="300" cy="230" rx="160" ry="190"/><ellipse cx="300" cy="230" rx="80" ry="190"/><path d="M70 230h460M85 155h430M85 305h430M130 95h340M130 365h340"/></g>
      <path d="M104 299C199 117 369 75 495 175" stroke="#66d6cf" strokeWidth="2" strokeDasharray="5 8"/>
      <circle cx="104" cy="299" r="6" fill="#70e2d9"/><circle cx="495" cy="175" r="6" fill="#70e2d9"/><circle cx="104" cy="299" r="16" stroke="#70e2d9" strokeOpacity=".35"/><circle cx="495" cy="175" r="16" stroke="#70e2d9" strokeOpacity=".35"/>
      <path d="M302 133l16-3 15-29 7 2-8 28 21 10 9-6 5 2-8 12-14 3-4-4-20-3-14 25-6-2 6-26-17-4-5 4-5-2 5-8 9 1z" fill="#e7f7f5" transform="rotate(7 320 135)"/>
    </svg>
    <div className="absolute left-5 top-5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.18em] text-[#a9d2d1] sm:left-7 sm:top-7"><span className="h-2 w-2 rounded-full bg-teal-300"/>Virtual operations</div>
    <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between rounded-2xl border border-white/10 bg-[#0a1c2c]/85 p-4 backdrop-blur-sm sm:bottom-7 sm:left-7 sm:right-7 sm:p-5"><div><p className="text-[10px] font-medium uppercase tracking-[.2em] text-slate-400">One community. Many destinations.</p><p className="mt-2 text-lg font-semibold text-white sm:text-xl">Your next flight starts here.</p></div><Plane className="mb-1 h-6 w-6 shrink-0 text-teal-300"/></div>
  </div>;
}

export default function PublicHome() {
  return <div className="min-h-screen bg-[#f5f7f7] font-sans text-[#142c40]">
    <header className="border-b border-white/10 bg-[#081d30] text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <a href="/" className="flex items-center gap-3" aria-label="EgyptAir Virtual Group home"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-300 text-[#0a2535]"><Plane className="h-5 w-5"/></span><span className="leading-tight"><span className="block text-sm font-bold tracking-wide">EGYPTAIR VIRTUAL</span><span className="block text-[10px] uppercase tracking-[.22em] text-slate-400">Group operations</span></span></a>
        <nav aria-label="Main navigation" className="flex items-center gap-5 text-sm"><a href="#about" className="hidden text-slate-300 transition hover:text-white sm:block">About the dashboard</a><a href="/admin" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-4 py-2.5 font-semibold transition hover:bg-white/10"><LockKeyhole className="h-3.5 w-3.5"/>Staff sign in</a></nav>
      </div>
    </header>
    <main>
      <section className="overflow-hidden bg-[#081d30] text-white"><div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:px-12 lg:pb-24">
        <div><p className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.22em] text-teal-300"><span className="h-px w-8 bg-teal-300"/>EgyptAir Virtual Group</p><h1 className="max-w-xl text-4xl font-semibold leading-[1.08] tracking-[-.04em] sm:text-5xl lg:text-6xl">A clearer view of <span className="text-teal-300">virtual operations.</span></h1><p className="mt-6 max-w-lg text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">A home for our team to plan routes, coordinate daily flights and review pilot reports—bringing our virtual airline operations together.</p><div className="mt-9 flex flex-wrap items-center gap-4"><a href="/admin" className="inline-flex items-center gap-3 rounded-full bg-teal-300 px-6 py-3.5 text-sm font-bold text-[#092b39] transition hover:bg-teal-200">Go to staff sign in <ArrowRight className="h-4 w-4"/></a><a href="#about" className="inline-flex items-center gap-2 px-2 py-3 text-sm font-medium text-slate-300 transition hover:text-white">Explore the dashboard <ArrowDown className="h-4 w-4"/></a></div><p className="mt-8 text-xs leading-5 text-slate-400">Built for flight simulation and virtual airline activities.</p></div>
        <FlightGraphic />
      </div></section>
      <section id="about" className="mx-auto max-w-7xl scroll-mt-6 px-5 py-16 sm:px-8 sm:py-24 lg:px-12"><div className="grid gap-8 lg:grid-cols-[.85fr_1.15fr] lg:gap-20"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#168c89]">The operations dashboard</p><h2 className="mt-4 max-w-md text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Everything our staff needs to keep flights moving.</h2><p className="mt-5 max-w-md leading-7 text-slate-600">The dashboard supports EgyptAir Virtual Group’s team behind the scenes, from preparing routes to reviewing flight reports.</p></div><div className="divide-y divide-slate-200 border-y border-slate-200">{features.map(({number,icon:Icon,title,text}) => <article key={number} className="grid grid-cols-[40px_1fr] gap-4 py-6 sm:grid-cols-[44px_1fr_auto] sm:gap-5"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e0f2ef] text-[#137c78]"><Icon className="h-5 w-5"/></div><div><h3 className="text-lg font-semibold">{title}</h3><p className="mt-1 max-w-lg text-sm leading-6 text-slate-600">{text}</p></div><span className="hidden font-mono text-xs text-slate-400 sm:block">{number}</span></article>)}</div></div></section>
      <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 sm:pb-24 lg:px-12"><div className="grid gap-8 rounded-[28px] bg-[#e5efed] p-7 sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center lg:p-12"><div><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-[#16807b]"><Globe2 className="h-4 w-4"/>Connected to our community</div><h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Made for our virtual airline team.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">The dashboard uses Atlas for route and PIREP information and helps staff coordinate route posts in Discord. Access to management tools is restricted to authorized staff.</p></div><a href="/admin" className="inline-flex w-fit items-center gap-3 rounded-full bg-[#0d3545] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#175064]">Staff sign in <ArrowRight className="h-4 w-4"/></a></div></section>
    </main>
    <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 px-5 py-7 text-xs leading-5 text-slate-500 sm:flex-row sm:px-8 lg:px-12"><span className="font-semibold text-[#345166]">EgyptAir Virtual Group · Operations dashboard</span><span>For simulation purposes only. Not affiliated with real-world flight operations.</span></div></footer>
  </div>;
}
