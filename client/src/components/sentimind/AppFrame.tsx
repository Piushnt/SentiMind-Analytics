import { useEffect, useState, type ReactNode } from "react";
import {
  Activity, Bot, ClipboardList, Database, FileChartColumn, Globe2,
  Layers3, MessageSquareText, Moon, Network, ShieldCheck, Sun,
  Workflow, type LucideIcon,
} from "lucide-react";
import type { PortConfigs } from "../../integrations/http-client";

type NavigationItem = {
  id: string;
  label: string;
  compact: string;
  icon: LucideIcon;
  phase?: string;
};

type Theme = "light" | "dark";
const THEME_KEY = "sentimind.theme.v1";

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

function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function AppFrame({ path, navigate, children, configs }: {
  path: string;
  navigate: (path: string) => void;
  children: ReactNode;
  configs: PortConfigs;
}) {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const configured = Object.values(configs).filter((config) => config.enabled && config.baseUrl.trim()).length;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // The selected theme remains active for this page even if browser storage is unavailable.
    }
  }, [theme]);

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => navigate("/")} aria-label="SentiMind Analytics, vue d’ensemble">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40"><path d="M28.5 12.5c-2.2-2.4-5-3.6-8.5-3.6-4.4 0-7.5 2.4-7.5 6s2.8 4.9 7.6 6c4.7 1.1 8.1 2.2 8.1 6.2 0 3.9-3.5 6.5-8.3 6.5-4 0-7.5-1.6-10.2-4.6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M8.8 12.7a13.7 13.7 0 0 1 22.1-4.1" fill="none" stroke="#A2D4E6" strokeWidth="1.7" strokeLinecap="round"/><circle cx="20" cy="20" r="2.2" fill="#A2D4E6"/></svg>
        </span>
        <span className="brand-name">senti<span>mind</span><small>ANALYTICS</small></span>
      </button>

      <nav className="primary-navigation" aria-label="Navigation principale">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const active = path === item.id;
          return <button key={item.id} className={`primary-nav-link ${active ? "active" : ""} ${item.phase === "Futur" ? "future-nav-link" : ""}`} onClick={() => navigate(item.id)} aria-label={item.label} aria-current={active ? "page" : undefined} title={item.label}>
            <Icon size={14} strokeWidth={1.8}/><span>{item.compact}</span>
          </button>;
        })}
      </nav>

      <div className="topbar-right">
        <span className="top-status" aria-label={`${configured} port${configured === 1 ? "" : "s"} activé${configured === 1 ? "" : "s"} et configuré${configured === 1 ? "" : "s"}`}>
          <Activity size={13}/><span>{configured ? `${configured} configuré${configured > 1 ? "s" : ""}` : "Non connecté"}</span>
        </span>
        <button className="theme-toggle" type="button" onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Activer le thème clair" : "Activer le thème sombre"} aria-pressed={theme === "dark"} title={theme === "dark" ? "Thème sombre actif" : "Thème clair actif"}>
          {theme === "dark" ? <Sun size={16}/> : <Moon size={16}/>}
        </button>
      </div>
    </header>

    <div className="app-body">
      <main id="main-content" className="main-content" tabIndex={-1}>{children}</main>
    </div>
  </div>;
}
