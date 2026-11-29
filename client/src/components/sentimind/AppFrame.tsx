import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bot, ClipboardList, Database, FileChartColumn, Globe2,
  Layers3, MessageSquareText, Network, Settings2, ShieldCheck,
  Workflow, type LucideIcon,
} from "lucide-react";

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
];
const utilityItems: NavigationItem[] = [
  { id: "/nlp", label: "NLP qualitatif", compact: "NLP", icon: MessageSquareText },
  { id: "/copilot", label: "Copilote & audit", compact: "Copilote", icon: Bot },
  { id: "/scraping", label: "Veille web", compact: "Veille", icon: Globe2, phase: "Futur" },
  { id: "/connections", label: "Paramètres", compact: "Paramètres", icon: Settings2 },
];

export function AppFrame({ path, navigate, children }: {
  path: string;
  navigate: (path: string) => void;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => navigate("/")} aria-label="SentiMind Analytics, vue d’ensemble">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40"><path d="M28.5 12.5c-2.2-2.4-5-3.6-8.5-3.6-4.4 0-7.5 2.4-7.5 6s2.8 4.9 7.6 6c4.7 1.1 8.1 2.2 8.1 6.2 0 3.9-3.5 6.5-8.3 6.5-4 0-7.5-1.6-10.2-4.6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M8.8 12.7a13.7 13.7 0 0 1 22.1-4.1" fill="none" stroke="#A2D4E6" strokeWidth="1.7" strokeLinecap="round"/><circle cx="20" cy="20" r="2.2" fill="#A2D4E6"/></svg>
        </span>
        <span className="brand-name">senti<span>mind</span><small>ANALYTICS</small></span>
      </button>

      <nav className="primary-navigation" aria-label="Navigation principale des modules">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const active = path === item.id;
          return <button key={item.id} className={`primary-nav-link ${active ? "active" : ""} ${item.phase === "Futur" ? "future-nav-link" : ""}`} onClick={() => navigate(item.id)} aria-label={item.label} aria-current={active ? "page" : undefined} title={item.label}>
            <Icon size={14} strokeWidth={1.8}/><span>{item.compact}</span>
          </button>;
        })}
      </nav>
      <span className="topbar-spacer" aria-hidden="true"/>
    </header>

      <nav className={`utility-rail ${utilityItems.some((item) => item.id === path) ? "active" : ""}`} aria-label="Navigation des modules complémentaires et paramètres">
        <span className="rail-mark" aria-hidden="true">S</span>
        <span className="rail-divider" aria-hidden="true"/>
        {utilityItems.map((item, index) => {
          const Icon = item.icon;
          const active = path === item.id;
          return <button key={item.id} className={`rail-link ${active ? "active" : ""} ${item.phase === "Futur" ? "future-rail-link" : ""} ${index === utilityItems.length - 1 ? "rail-settings-link" : ""}`} onClick={() => navigate(item.id)} aria-label={item.label} aria-current={active ? "page" : undefined} title={item.label}>
            <Icon size={18} strokeWidth={1.8}/><span>{item.compact}</span>
          </button>;
        })}
      </nav>

    <div className="app-body">
      <main id="main-content" className="main-content" tabIndex={-1}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={path}
            className="route-transition"
            initial={reduceMotion ? false : { opacity: 0, y: 9 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: reduceMotion ? 0 : 0.24, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  </div>;
}
