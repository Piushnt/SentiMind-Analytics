import { useEffect, useState, type ReactNode } from "react";
import {
  Activity, Bot, Boxes, ClipboardList, Database, FileChartColumn, Globe2,
  Layers3, Menu, MessageSquareText, Network, Settings2, ShieldCheck,
  Workflow, X, type LucideIcon,
} from "lucide-react";
import type { PortConfigs } from "../../integrations/http-client";

type NavigationItem = {
  id: string;
  label: string;
  compact: string;
  icon: LucideIcon;
  phase?: string;
};

const navigationItems: NavigationItem[] = [
  { id: "/", label: "Vue d’ensemble", compact: "Accueil", icon: Layers3 },
  { id: "/surveys", label: "Enquêtes", compact: "Enquêtes", icon: ClipboardList, phase: "MVP" },
  { id: "/ingestion", label: "Ingestion", compact: "Ingest.", icon: Database, phase: "MVP" },
  { id: "/guardrail", label: "Qualité & gouvernance", compact: "Qualité", icon: ShieldCheck, phase: "MVP" },
  { id: "/intent", label: "Intention", compact: "Intention", icon: Workflow, phase: "MVP" },
  { id: "/quant", label: "Quantitatif", compact: "Quant", icon: FileChartColumn, phase: "MVP" },
  { id: "/nlp", label: "NLP qualitatif", compact: "NLP", icon: MessageSquareText, phase: "MVP" },
  { id: "/copilot", label: "Copilote & audit", compact: "Copilote", icon: Bot, phase: "MVP" },
  { id: "/scraping", label: "Veille web", compact: "Veille", icon: Globe2, phase: "Futur" },
  { id: "/connections", label: "Ports & connexions", compact: "Ports", icon: Network },
];

const railItems: Array<{ id: string; label: string; icon: LucideIcon }> = [
  { id: "/", label: "Espace de travail", icon: Layers3 },
  { id: "/intent", label: "Analyse", icon: Activity },
  { id: "/scraping", label: "Extensions", icon: Boxes },
  { id: "/connections", label: "Configuration", icon: Settings2 },
];
const railTargetByPath: Record<string, string> = {
  "/": "/", "/surveys": "/", "/ingestion": "/",
  "/intent": "/intent", "/guardrail": "/intent", "/quant": "/intent", "/nlp": "/intent", "/copilot": "/intent",
  "/scraping": "/scraping", "/connections": "/connections",
};

export function AppFrame({ path, navigate, children, configs }: {
  path: string;
  navigate: (path: string) => void;
  children: ReactNode;
  configs: PortConfigs;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const configured = Object.values(configs).filter((config) => config.enabled && config.baseUrl.trim()).length;

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const go = (target: string) => {
    navigate(target);
    setMenuOpen(false);
  };

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => go("/")} aria-label="SentiMind Analytics, vue d’ensemble">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40"><path d="M28.5 12.5c-2.2-2.4-5-3.6-8.5-3.6-4.4 0-7.5 2.4-7.5 6s2.8 4.9 7.6 6c4.7 1.1 8.1 2.2 8.1 6.2 0 3.9-3.5 6.5-8.3 6.5-4 0-7.5-1.6-10.2-4.6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M8.8 12.7a13.7 13.7 0 0 1 22.1-4.1" fill="none" stroke="#A2D4E6" strokeWidth="1.7" strokeLinecap="round"/><circle cx="20" cy="20" r="2.2" fill="#A2D4E6"/></svg>
        </span>
        <span className="brand-name">senti<span>mind</span><small>ANALYTICS</small></span>
      </button>

      <nav id="mobile-navigation" className={`primary-navigation ${menuOpen ? "navigation-open" : ""}`} aria-label="Navigation principale">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const active = path === item.id;
          return <button key={item.id} className={`primary-nav-link ${active ? "active" : ""} ${item.phase === "Futur" ? "future-nav-link" : ""}`} onClick={() => go(item.id)} aria-label={item.label} aria-current={active ? "page" : undefined} title={item.label}>
            <Icon size={14} strokeWidth={1.8}/><span>{item.compact}</span>
          </button>;
        })}
      </nav>

      <div className="topbar-right">
        <span className="top-status" aria-label={`${configured} port${configured === 1 ? "" : "s"} activé${configured === 1 ? "" : "s"} et configuré${configured === 1 ? "" : "s"}`}>
          <Activity size={13}/><span>{configured ? `${configured} configuré${configured > 1 ? "s" : ""}` : "Non connecté"}</span>
        </span>
        <button className="icon-button" onClick={() => go("/connections")} aria-label="Ouvrir les connexions"><Settings2 size={16}/></button>
        <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-controls="mobile-navigation" aria-label={menuOpen ? "Fermer la navigation" : "Ouvrir la navigation"}>
          {menuOpen ? <X size={18}/> : <Menu size={18}/>}
        </button>
      </div>
    </header>

    {menuOpen && <button className="navigation-backdrop" aria-label="Fermer la navigation" onClick={() => setMenuOpen(false)}/>}
    <div className="app-body">
      <aside className="sidebar" aria-label="Accès rapides">
        <nav className="sidebar-rail" aria-label="Raccourcis">
          {railItems.map((item) => {
            const Icon = item.icon;
            const active = railTargetByPath[path] === item.id;
            return <button key={item.id} className={`rail-link ${active ? "active" : ""}`} onClick={() => go(item.id)} aria-label={item.label} title={item.label} aria-current={active ? "page" : undefined}><Icon size={18} strokeWidth={1.8}/></button>;
          })}
        </nav>
      </aside>
      <main id="main-content" className="main-content" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}
