import { useState, useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Menu, Salad, Sparkles, Settings, Utensils, Sun, Moon } from "lucide-react";

export default function AppShell(){
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => 
    localStorage.getItem("ui:dark") === "1" || window.matchMedia?.("(prefers-color-scheme: dark)").matches
  );

  useEffect(()=>{
    localStorage.setItem("ui:dark", dark ? "1":"0");
    document.documentElement.classList.toggle("dark", dark);
  },[dark]);

  return (
    <div className="min-h-screen flex flex-col app-gradient">
      {/* Topbar */}
      <header className="sticky top-0 z-30 backdrop-blur bg-white/70 dark:bg-[#0b1220]/70 border-b border-[var(--border)]">
        <div className="container-app h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 grid place-content-center rounded-xl bg-[var(--brand)] text-white">
              <Salad size={18}/>
            </div>
            <div className="font-semibold tracking-tight">Diet Planner</div>
            <span className="hidden sm:inline text-xs text-gray-500">local-first</span>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            <Tab to="/" label="Recommend" icon={<Sparkles size={16}/>}/>
            <Tab to="/plan" label="Plan" icon={<Utensils size={16}/>}/>
            <Tab to="/settings" label="Settings" icon={<Settings size={16}/>}/>
          </nav>

          <div className="flex items-center gap-2">
            <button className="btn-ghost px-3 py-2 rounded-xl" onClick={()=>setDark(d=>!d)} title="Toggle theme">
              {dark ? <Sun size={16}/> : <Moon size={16}/>}
            </button>
            <button className="md:hidden btn-ghost px-3 py-2 rounded-xl" onClick={()=>setOpen(o=>!o)}>
              <Menu size={18}/>
            </button>
          </div>
        </div>
        {/* Mobile drawer */}
        {open && (
          <div className="md:hidden border-t border-[var(--border)] bg-white/80 dark:bg-[#0b1220]/80 backdrop-blur">
            <div className="container-app py-2 flex flex-col gap-1">
              <Tab to="/" label="Recommend" onClick={()=>setOpen(false)} />
              <Tab to="/plan" label="Plan" onClick={()=>setOpen(false)} />
              <Tab to="/settings" label="Settings" onClick={()=>setOpen(false)} />
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 py-6">
        <div className="container-app">
          <Outlet/>
        </div>
      </main>

      <footer className="border-t border-[var(--border)]">
        <div className="container-app py-4 text-xs text-gray-500">
          Built with React + Tailwind. Local storage only.
        </div>
      </footer>
    </div>
  );
}

function Tab({to, label, icon, onClick}){
  const base = "px-3 py-2 rounded-xl text-sm font-medium";
  const classes = ({isActive}) =>
    isActive
      ? `${base} bg-[var(--brand)]/20 text-[var(--ink)]`
      : `${base} text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10`;
  return (
    <NavLink to={to} className={classes} onClick={onClick}>
      <span className="inline-flex items-center gap-2">{icon}{label}</span>
    </NavLink>
  );
}
