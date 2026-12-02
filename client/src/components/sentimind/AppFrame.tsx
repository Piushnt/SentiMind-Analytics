import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Bot,
  ClipboardList,
  Database,
  FileChartColumn,
  Globe2,
  Layers3,
  MessageSquareText,
  Settings2,
  ShieldCheck,
  Workflow,
  type LucideIcon,
} from "lucide-react";

type NavigationItem = {
  id: string;
  label: string;
  compact: string;
  icon: LucideIcon;
};

const primaryItems: NavigationItem[] = [
  { id: "/", label: "Vue d’ensemble", compact: "Accueil", icon: Layers3 },
  {
    id: "/surveys",
    label: "Enquêtes",
    compact: "Enquêtes",
    icon: ClipboardList,
  },
  {
    id: "/ingestion",
    label: "Ingestion",
    compact: "Ingestion",
    icon: Database,
  },
  { id: "/guardrail", label: "Qualité", compact: "Qualité", icon: ShieldCheck },
  { id: "/intent", label: "Intention", compact: "Intention", icon: Workflow },
  {
    id: "/quant",
    label: "Quantitatif",
    compact: "Quant",
    icon: FileChartColumn,
  },
  {
    id: "/nlp",
    label: "Analyse qualitative",
    compact: "NLP",
    icon: MessageSquareText,
  },
  {
    id: "/copilot",
    label: "Copilote et audit",
    compact: "Copilote",
    icon: Bot,
  },
  { id: "/scraping", label: "Veille web", compact: "Veille", icon: Globe2 },
  {
    id: "/connections",
    label: "Paramètres",
    compact: "Paramètres",
    icon: Settings2,
  },
];

const dockItems = primaryItems.slice(6);

export function AppFrame({
  path,
  navigate,
  children,
}: {
  path: string;
  navigate: (path: string) => void;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
  }, [path]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Passer au contenu
      </a>
      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => navigate("/")}
          aria-label="SentiMind Analytics, vue d’ensemble"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 40 40">
              <path
                d="M28.5 12.5c-2.2-2.4-5-3.6-8.5-3.6-4.4 0-7.5 2.4-7.5 6s2.8 4.9 7.6 6c4.7 1.1 8.1 2.2 8.1 6.2 0 3.9-3.5 6.5-8.3 6.5-4 0-7.5-1.6-10.2-4.6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M8.8 12.7a13.7 13.7 0 0 1 22.1-4.1"
                fill="none"
                stroke="var(--pastel-blue)"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle cx="20" cy="20" r="2.2" fill="var(--pastel-mint)" />
            </svg>
          </span>
          <span className="brand-name">
            senti<span>mind</span>
            <small>ANALYTICS</small>
          </span>
        </button>

        <nav className="primary-navigation" aria-label="Navigation principale">
          {primaryItems.map(({ id, label, compact, icon: Icon }, index) => {
            const active = path === id;
            return (
              <button
                type="button"
                key={id}
                className={`primary-nav-link ${index >= 6 ? "mobile-extra" : ""} ${active ? "active" : ""}`}
                onClick={() => navigate(id)}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                title={label}
              >
                <Icon size={15} strokeWidth={1.85} />
                <span>{compact}</span>
              </button>
            );
          })}
        </nav>
        <span className="topbar-spacer" aria-hidden="true" />
      </header>

      <nav className="utility-rail" aria-label="Navigation complémentaire">
        {dockItems.map(({ id, label, icon: Icon }) => {
          const active = path === id;
          return (
            <button
              type="button"
              key={id}
              className={`rail-link ${active ? "active" : ""}`}
              onClick={() => navigate(id)}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              title={label}
            >
              <Icon size={18} strokeWidth={1.8} />
            </button>
          );
        })}
      </nav>

      <div className="app-body">
        <main
          id="main-content"
          className="main-content"
          tabIndex={-1}
          ref={mainRef}
          aria-label="Contenu principal"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={path}
              className="route-transition"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -3 }}
              transition={{
                duration: reduceMotion ? 0 : 0.24,
                ease: "easeOut",
              }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
